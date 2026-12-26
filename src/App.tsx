import { useEffect, useMemo, useRef, useState } from 'react';
import { PLACES, VISIBLE_PLACES } from './data/places';
import { decodeLikes, isLikesHash } from './lib/likesLink';
import { keepFriend, readFriend } from './lib/friendLikes';
import { filterBy, NO_FILTERS, sortPlaces, type Filters, type SortKey } from './lib/filters';
import { nameFirst } from './lib/search';
import { useLikes } from './lib/useLikes';
import { driveMinutes } from './lib/driveTime';
import { usePlanSession } from './lib/usePlanSession';
import { placeAt, type Plan } from './lib/itinerary';
import type { DayNumber } from './lib/route';
import { focusSoon } from './lib/focusSoon';
import { closeIntro, introClosed } from './lib/intro';
import { isBuild, isDetail } from './lib/route';
import { useRoute } from './lib/useRoute';
import { tripDayOf } from './lib/tripDate';
import { planStops } from './lib/planStops';
import { clusterName } from './map/clusters';
import ExploreArea from './ui/areas/ExploreArea';
import { BuildArea, GuideArea, ItineraryArea, PrepareArea, preloadArea, preloadWhenIdle } from './ui/areas/lazyAreas';
import { FIRST_ANSWERS } from './ui/build/answers';
import { changeKey, mergePlan, planDiff } from './lib/mergePlans';
import MergePanel from './ui/merge/MergePanel';
import { mergedText } from './ui/merge/mergeText';
import PrintPlan from './ui/print/PrintPlan';
import { useStaleLayerGuard } from './ui/explore/useBackLayer';
import PlanNotice from './ui/PlanNotice';
import AppShell, { AREA_LABEL } from './ui/shell/AppShell';
import MapStage from './ui/shell/MapStage';
import { askedDate } from './ui/plan/AskDate';
import { dayCount } from './ui/plan/board';
import UndoToast from './ui/plan/UndoToast';
import Sheet from './ui/shell/Sheet';
import { useShellSheet } from './ui/shell/useShellSheet';
import { systemClock, tripToday, type Clock } from './ui/today/now';

const KNOWN_IDS = new Set(PLACES.map((p) => p.id));
const VISIBLE_IDS = new Set(VISIBLE_PLACES.map((p) => p.id));
/** Vị trí chỉ đoán được tới xã: bản đồ không có cột, không vẽ đường tới đó. */
const ROUGH = new Set(PLACES.filter((p) => p.coordPrecision === 'xa').map((p) => p.id));

export default function App({ clock = systemClock }: { clock?: Clock } = {}) {
  const session = usePlanSession(KNOWN_IDS);
  const { plan } = session;
  /** Ngày đang đi của chuyến; ngoài chuyến thì null. */
  const tripNow = () => tripToday(plan, PLACES, driveMinutes, clock());
  const nav = useRoute(() => (tripNow() ? { area: 'lich-trinh', today: true } : null));
  const { route } = nav;
  const selected = (route.area === 'kham-pha' && VISIBLE_PLACES.find((p) => p.id === route.placeId)) || null;
  const sheet = useShellSheet(route, nav);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sortKey, setSort] = useState<SortKey>('nen');
  const [compact, setCompact] = useState(false);
  const { likes } = useLikes();
  const [friend, setFriend] = useState(() => readFriend(VISIBLE_IDS));
  const [brokenLink, setBrokenLink] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  /** Thẻ đang đứng yên trong dải vuốt, hay dòng lịch vừa chạm: bản đồ dời tới điểm đó. */
  const [focusedId, setFocusedId] = useState<string | null>(null);
  /** Cụm vừa bấm trên bản đồ: danh sách chỉ còn các điểm đó, bản đồ vẫn đủ. */
  const [cluster, setCluster] = useState<string[] | null>(null);
  const exploring = route.area === 'kham-pha';
  // Lịch gợi ý chưa nhận thì chưa phải lịch của mình.
  const planned = useMemo(
    () => new Set(session.trial ? [] : VISIBLE_PLACES.filter((p) => placeAt(plan, p.id) !== null).map((p) => p.id)),
    [plan, session.trial],
  );
  const liked = useMemo(() => new Set(likes.ids), [likes]);
  // Lịch trống thì không còn gì để xếp theo.
  const sort = sortKey === 'lich' && !planned.size ? 'nen' : sortKey;
  const shown = useMemo(() => {
    const ctx = { liked, planned, drive: driveMinutes };
    return nameFirst(sortPlaces(filterBy(VISIBLE_PLACES, query, filters, ctx), sort, ctx), query);
  }, [query, filters, sort, liked, planned]);
  const matching = route.area === 'kham-pha' && !!route.hopY;
  /** Điểm của cả hai danh sách tim; điểm chung đứng cột, còn lại là chấm. */
  const matchPins = useMemo(() => {
    if (!matching || !friend) return null;
    const ids = new Set([...likes.ids, ...friend.ids]);
    return {
      places: VISIBLE_PLACES.filter((p) => ids.has(p.id)),
      liked: likes.ids.filter((id) => friend.ids.includes(id)),
      dots: [...ids].filter((id) => !(likes.ids.includes(id) && friend.ids.includes(id))),
    };
  }, [matching, friend, likes]);
  // Bản đồ hiện đúng những điểm đang lọc; điểm đang mở thì luôn có.
  const mapPlaces = useMemo(() => {
    const list = matchPins ? matchPins.places : exploring ? shown : VISIBLE_PLACES;
    return selected && !list.includes(selected) ? [...list, selected] : list;
  }, [exploring, shown, selected, matchPins]);
  const listed = useMemo(() => (cluster ? shown.filter((p) => cluster.includes(p.id)) : shown), [shown, cluster]);
  const desktop = sheet.mode === 'page';
  useEffect(() => {
    setFocusedId(null);
    setHoveredId(null);
  }, [route.area, selected?.id]);
  /** Đổi cách tìm thì bỏ lọc theo cụm và thôi bám theo thẻ cũ. */
  const refilter = () => {
    setCluster(null);
    setFocusedId(null);
  };
  const openCluster = (ids: string[]) => {
    if (!exploring) return;
    setCluster(ids);
    setFocusedId(null);
    if (selected) nav.close();
  };
  /** Điện thoại: ô tìm nổi che mép trên bản đồ. */
  const searchCover = exploring && !selected && sheet.mode === 'sheet' ? 62 : 0;
  /** Ngày đang xem ở Lịch trình. Địa chỉ không ghi thì: hôm nay nếu đang đi, không thì ngày xem lần trước. */
  const viewedDay = useRef<DayNumber>(1);
  const asked = (route.area === 'lich-trinh' && route.day) || tripDayOf(plan, clock()) || viewedDay.current;
  const activeDay: DayNumber = asked <= dayCount(plan) ? asked : 1;
  const today = route.area === 'lich-trinh' && !!route.today;
  if (route.area === 'lich-trinh' && !today) viewedDay.current = activeDay;
  /** Ngày màn Hôm nay đang bày. */
  const [todayDay, setTodayDay] = useState<DayNumber>(1);
  // Màn Hôm nay trên điện thoại không tải bản đồ; bản đồ đã dựng rồi thì giữ.
  const mapUsed = useRef(false);
  if (!today || sheet.layout === 'cot') mapUsed.current = true;

  // Link `#t=`: cất danh sách người kia gửi rồi sang Hợp ý. Tim của mình giữ nguyên.
  useEffect(() => {
    const { hash } = window.location;
    if (!isLikesHash(hash)) return;
    const got = decodeLikes(hash.slice(3), VISIBLE_IDS);
    const usable = got?.ids.length ? got : null;
    if (usable) {
      keepFriend(usable);
      setFriend(usable);
    }
    setBrokenLink(!usable);
    nav.replace({ area: 'kham-pha', hopY: true });
    // `route` của danh sách luôn là một đối tượng: phải so cả địa chỉ, kẻo dán link vào tab đang mở không chạy.
  }, [route, window.location.hash, nav.replace]);

  useEffect(preloadWhenIdle, []);
  useStaleLayerGuard();
  useEffect(() => {
    if (session.linkResolved) nav.replace({ area: 'lich-trinh' });
  }, [session.linkResolved, nav.replace]);

  // Xếp lịch giúp mình: câu trả lời và danh sách điểm chỉ nhớ trong phiên.
  // Đang xem lịch được gửi thì chưa xếp được: lịch đó chưa phải của mình.
  const building = isBuild(route) && !session.viewingShared;
  useEffect(() => {
    if (isBuild(route) && session.viewingShared) nav.replace({ area: 'lich-trinh' });
  }, [route, session.viewingShared, nav.replace]);
  /** Màn được mở từ một danh sách tim: đóng lại thì focus về nút đó. */
  const fromList = useRef(false);
  useEffect(() => {
    if (building || !fromList.current) return;
    fromList.current = false;
    if (route.area === 'kham-pha') focusSoon('[data-xep]', { preventScroll: true });
  }, [building, route.area]);
  const [answers, setAnswers] = useState(FIRST_ANSWERS);
  const [must, setMust] = useState<string[]>([]);
  const [preview, setPreview] = useState<Plan | null>(null);
  const openBuild = (ids: string[] = []) => {
    setMust(ids);
    fromList.current = route.area === 'kham-pha';
    nav.navigate({ area: 'lich-trinh', build: true });
  };

  const mapMode = route.area === 'lich-trinh' ? 'lich-trinh' : 'kham-pha';
  // Ở Khám phá, lịch gợi ý chưa nhận thì cột mốc không đeo số ngày.
  // Trên màn rộng, bản đồ vẽ luôn lịch đang xem thử.
  const drawn = (desktop && preview) || plan;
  const stops = session.trial && mapMode === 'kham-pha' ? [] : planStops(drawn).filter((s) => !ROUGH.has(s.id));
  /** Bảng lịch đang bày các ngày cạnh nhau: bản đồ hiện cả chuyến. */
  const [allDays, setAllDays] = useState(false);
  /** Dòng lịch đã mở trang chi tiết: đóng lại thì focus về đúng dòng đó. */
  const openedFromBoard = useRef<string | null>(null);
  const [intro, setIntro] = useState(() => !introClosed());
  const dismissIntro = () => {
    closeIntro();
    setIntro(false);
  };
  useEffect(() => {
    document.title = `${selected?.name ?? (building ? 'Xếp lịch giúp mình' : AREA_LABEL[route.area])} · Đắk Lắk`;
  }, [route.area, selected, building]);
  // Báo "không có địa điểm" chỉ cho tới khi đi chỗ khác.
  const arrived = useRef<string | null>(null);
  useEffect(() => {
    if (!nav.missing) return void (arrived.current = null);
    const at = `${route.area}/${selected?.id ?? ''}`;
    if (arrived.current === null) arrived.current = at;
    else if (arrived.current !== at) nav.dismissMissing();
  }, [nav.missing, route.area, selected?.id, nav.dismissMissing]);
  // Câu báo thuộc về trang vừa đứng: sang trang khác thì cất, trừ Lịch trình vì ở đó hoàn tác được đúng việc ấy.
  const page = [route.area, selected?.id, today, building, matching].join();
  const lastPage = useRef(page);
  useEffect(() => {
    if (lastPage.current === page) return;
    lastPage.current = page;
    if (route.area !== 'lich-trinh' || today || building) session.clearMessage();
  }, [page]);
  const openPlace = (id: string) => {
    openedFromBoard.current = route.area === 'lich-trinh' ? id : null;
    sheet.resetDetail();
    nav.navigate({ area: 'kham-pha', placeId: id });
  };
  const openNearby = (id: string, scrolled: number) => {
    sheet.resetDetail();
    nav.navigate({ area: 'kham-pha', placeId: id }, scrolled);
  };
  useEffect(() => {
    const id = openedFromBoard.current;
    if (!id || isDetail(route)) return;
    openedFromBoard.current = null;
    // Tấm chưa kéo hết thì người dùng không tự cuộn lại được: đừng để focus làm trôi bảng.
    const still = sheet.mode === 'sheet' && sheet.level !== 'cao';
    if (route.area === 'lich-trinh') focusSoon([`[data-today="${id}"]`, `[data-item="${id}"] button.dong__ten`], { preventScroll: still });
  }, [route.area, selected?.id]);
  const backLabel = nav.from?.startsWith('#/lich-trinh')
    ? 'Quay lại lịch trình'
    : nav.from?.startsWith('#/hop-y')
      ? 'Quay lại Hợp ý'
      : nav.from?.startsWith('#/cam-nang')
      ? 'Quay lại cẩm nang'
      : nav.from?.startsWith('#/chuan-bi')
        ? 'Quay lại Chuẩn bị'
        : undefined;
  /** Người mới thêm một điểm từ Khám phá thì cũng nhận luôn lịch gợi ý chưa chắc đã xem: nói rõ. */
  const changeFromExplore = (next: Plan, message: string) => {
    const added = PLACES.find((p) => placeAt(plan, p.id) === null && placeAt(next, p.id) !== null);
    session.change(next, message, undefined, added && `Đã thêm ${added.name} vào lịch gợi ý và lưu lại.`);
  };
  const closeBuild = () => {
    nav.close();
    if (!fromList.current) focusSoon('.plan__dau h2', { preventScroll: true });
  };
  /** Vừa bấm "Dùng lịch này": Lịch trình hỏi ngày đi nếu chưa có. */
  const [askDate, setAskDate] = useState(false);
  const took = () => setAskDate(!askedDate());
  const useBuilt = (next: Plan) => {
    const label = 'Đã thay bằng lịch mới.';
    if (!session.change(next, label, undefined, label)) {
      if (session.viewingShared) return;
      if (session.trial) session.accept();
    }
    took();
    if (nav.from?.startsWith('#/lich-trinh')) nav.close();
    else nav.replace({ area: 'lich-trinh' });
    focusSoon('.plan__dau h2', { preventScroll: true });
  };
  const chooseShared = (use: boolean) => {
    session.chooseShared(use);
    if (use) took();
    nav.replace({ area: 'lich-trinh' });
    focusSoon('.plan__dau h2', { preventScroll: true });
  };

  /** Lớp "Gộp hai lịch" đang mở; các dòng đã tích chờ lớp đóng xong mới áp dụng. */
  const [merging, setMerging] = useState<{ mine: Plan; theirs: Plan } | null>(null);
  const toMerge = useRef<ReadonlySet<string> | null>(null);
  const closeMerge = () => {
    setMerging(null);
    const accept = toMerge.current;
    toMerge.current = null;
    if (!accept || !merging) return;
    session.mergeShared((mine) => {
      const next = mergePlan(mine, merging.theirs, accept, { places: PLACES, drive: driveMinutes });
      return { plan: next, text: mergedText(planDiff(mine, merging.theirs).filter((c) => accept.has(changeKey(c))), next) };
    });
    nav.replace({ area: 'lich-trinh' });
    focusSoon('.plan__dau h2', { preventScroll: true });
  };
  const openMerge = () => {
    const mine = session.ownPlanNow();
    if (mine) setMerging({ mine, theirs: plan });
  };

  const notice = (
    <PlanNotice
      message={
        session.viewingShared
          ? `Lịch này được gửi cho bạn. Bấm "Dùng lịch này" để lưu và sửa. Lịch của người gửi không đổi.${session.hasOwnPlan ? ' Lịch của bạn vẫn còn nguyên.' : ''}`
          : session.linkError
            ? 'Link lịch trình bị thiếu hoặc hỏng'
            : session.damaged
              ? 'Lịch đã lưu trên máy bị hỏng nên chưa đọc được. Bản gốc vẫn được giữ lại.'
              : nav.missing
      }
    >
      {session.viewingShared ? (
        <>
          <button type="button" className="btn btn--primary" onClick={() => chooseShared(true)}>
            Dùng lịch này
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => chooseShared(false)}>
            {session.hasOwnPlan ? 'Giữ lịch của mình' : 'Xem lịch gợi ý'}
          </button>
          {session.hasOwnPlan && (
            <button type="button" className="btn btn--ghost" onClick={openMerge}>
              Gộp hai lịch
            </button>
          )}
        </>
      ) : (
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => {
            (session.linkError ? session.dismissLinkError : session.damaged ? session.dismissDamaged : nav.dismissMissing)();
            focusSoon('#noi-dung', { preventScroll: true });
          }}
          aria-label="Đóng thông báo"
        >
          Đóng
        </button>
      )}
    </PlanNotice>
  );

  const panel = (
    <Sheet
      mode={sheet.mode}
      label={AREA_LABEL[route.area]}
      level={sheet.level}
      heights={sheet.heights}
      onLevelChange={sheet.setLevel}
    >
      {route.area === 'kham-pha' && (
        <ExploreArea
          places={listed}
          cluster={cluster && `${cluster.length} điểm quanh ${clusterName(cluster, VISIBLE_PLACES)}`}
          onClearCluster={() => setCluster(null)}
          allPlaces={PLACES}
          plan={plan}
          query={query}
          onQuery={(q) => {
            refilter();
            setQuery(q);
          }}
          filters={filters}
          onFilters={(v) => {
            refilter();
            setFilters(v);
          }}
          sort={sort}
          onSort={setSort}
          wide={sheet.layout === 'cot'}
          compact={compact}
          onCompact={setCompact}
          match={matching}
          friend={friend}
          brokenLink={brokenLink}
          onOpenMatch={() => {
            setBrokenLink(false);
            nav.navigate({ area: 'kham-pha', hopY: true });
          }}
          onCloseMatch={() => {
            setBrokenLink(false);
            nav.close();
          }}
          onBuildFrom={session.viewingShared ? undefined : openBuild}
          onNotice={session.notify}
          selected={selected}
          level={sheet.level}
          floating={sheet.mode === 'sheet'}
          hoveredId={hoveredId}
          onHoverPlace={setHoveredId}
          onFocusPlace={setFocusedId}
          onOpenPlace={openPlace}
          onOpenNearby={openNearby}
          detailScroll={nav.scroll}
          onClosePlace={nav.close}
          backLabel={backLabel}
          trial={session.trial}
          onDismissIntro={intro && session.trial ? dismissIntro : undefined}
          onChangePlan={changeFromExplore}
          onOpenCulture={(id) => nav.navigate({ area: 'cam-nang', sectionId: id })}
          onShowOnMap={() => sheet.setLevel('thap')}
        />
      )}
      {building && (
        <BuildArea
          plan={plan}
          answers={answers}
          onAnswers={setAnswers}
          must={must}
          shared={!!nav.from?.startsWith('#/hop-y')}
          liked={liked}
          onUse={useBuilt}
          onClose={closeBuild}
          onPreview={setPreview}
        />
      )}
      {route.area === 'lich-trinh' && !building && (
        <ItineraryArea
          onBuild={openBuild}
          plan={plan}
          places={PLACES}
          trial={session.trial}
          desktop={sheet.layout === 'cot'}
          day={activeDay}
          onDay={(day) => {
            setFocusedId(null);
            nav.replace({ area: 'lich-trinh', day });
          }}
          onWide={setAllDays}
          onFocusPlace={(id) => !ROUGH.has(id) && setFocusedId(id)}
          readOnly={session.viewingShared}
          liked={liked}
          onChange={session.change}
          onAccept={() => {
            session.accept();
            took();
          }}
          askDate={askDate}
          onAskedDate={() => setAskDate(false)}
          onStartEmpty={session.startEmpty}
          onPreviewDays={session.previewDays}
          onOpenPlace={openPlace}
          onOpenGuide={(id) => nav.navigate({ area: 'cam-nang', sectionId: id })}
          onNotice={session.notify}
          undoLabel={session.undoLabel}
          onUndo={session.undo}
          today={today}
          clock={clock}
          todayLiked={liked}
          onToday={(on) => nav.navigate(on ? { area: 'lich-trinh', today: true } : { area: 'lich-trinh' })}
          onAllTrip={(day) => nav.navigate({ area: 'lich-trinh', day })}
          onTodayDay={setTodayDay}
        />
      )}
      {route.area === 'cam-nang' && (
        <GuideArea
          sectionId={route.sectionId ?? null}
          onSectionChange={(id) => nav.replace({ area: 'cam-nang', sectionId: id ?? undefined })}
          onOpenPlace={openPlace}
        />
      )}
      {route.area === 'chuan-bi' && (
        <PrepareArea
          plan={plan}
          onChangePlan={session.change}
          onOpenPlace={openPlace}
          onOpenGuide={(id) => nav.navigate({ area: 'cam-nang', sectionId: id })}
          onOpenDay={(day) => nav.navigate({ area: 'lich-trinh', day })}
        />
      )}
    </Sheet>
  );

  return (
    <>
      <AppShell
        area={route.area}
        // Trong ngày đi, tab Lịch trình mở thẳng Hôm nay.
        onArea={(area) => nav.navigate(area === 'lich-trinh' && tripNow() ? { area, today: true } : { area })}
        onIntent={preloadArea}
        notice={notice}
        panel={panel}
        stage={
          mapUsed.current && <MapStage
            places={mapPlaces}
            liked={matchPins ? matchPins.liked : likes.ids}
            dots={matchPins?.dots}
            mode={mapMode}
            stops={stops}
            activeDay={today ? todayDay : route.area === 'lich-trinh' && !allDays && !building ? activeDay : null}
            selectedId={selected?.id ?? null}
            hoveredId={desktop && exploring ? hoveredId : null}
            onHover={desktop ? setHoveredId : undefined}
            focusedId={exploring && desktop ? null : focusedId}
            onOpenCluster={openCluster}
            covered={{ top: searchCover, bottom: sheet.covered.bottom }}
            onSelect={(id) => (id ? openPlace(id) : nav.close())}
            onUserPan={() => {
              setFocusedId(null);
              sheet.lower();
            }}
          />
        }
      />
      {merging && <MergePanel {...merging} onMerge={(accept) => (toMerge.current = accept)} onClose={closeMerge} />}
      <UndoToast message={session.message} onUndo={session.undo} onClose={session.clearMessage} />
      <PrintPlan
        plan={plan}
        places={PLACES}
        status={session.viewingShared ? 'Lịch được gửi cho bạn' : session.trial ? 'Lịch gợi ý, chưa lưu' : undefined}
      />
    </>
  );
}
