import type { CultureSectionId } from '../data/types';

export interface CultureSection {
  id: CultureSectionId;
  title: string;
  /** Markdown ngắn: đoạn văn, gạch đầu dòng "- ", **đậm**. */
  body: string;
  sources: string[];
}

export const CULTURE: CultureSection[] = [
  {
    id: 'nha-dai',
    title: 'Nhà dài Ê Đê và chế độ mẫu hệ',
    body: `Người Ê Đê sống trong những **ngôi nhà dài** dựng trên sàn cao. Nhà có thể dài thêm mỗi khi trong nhà có một người con gái lấy chồng, nên chiều dài nói lên số người trong đại gia đình.

Xã hội Ê Đê theo **chế độ mẫu hệ**:
- Con mang họ mẹ.
- Sau cưới, chú rể thường về ở nhà vợ.
- Người con gái út giữ vai trò nối nghiệp và chăm lo nhà cửa, tài sản của gia đình.
- Trong lễ cưới truyền thống, nhà gái là bên chủ động đi hỏi.

Ngày nay nhiều nhà dài đã ngắn đi hoặc thay bằng nhà hiện đại, và mỗi buôn mỗi khác. Buôn Akô Dhông ngay trong thành phố là chỗ dễ ghé nhất để nhìn tận mắt. Đi chậm, hỏi han lễ phép, bạn sẽ nghe được rất nhiều chuyện hay.`,
    sources: [
      'https://nhandan.vn/nha-dai-cua-nguoi-e-de-post432718.html',
      'https://nhandan.vn/dan-toc-e-de-post723907.html',
      'https://daidoanket.vn/nha-dai-cua-nguoi-e-de-10203927.html',
    ],
  },
  {
    id: 'nguoi-mnong-ho-lak',
    title: "Người M'Nông và hồ Lắk",
    body: `Quanh hồ Lắk có nhiều buôn của người **M'Nông**, trong đó buôn Jun là nơi khách hay ghé nhất. Hồ là nguồn sống: bắt cá, đi lại, lên nương rẫy đều nhờ thuyền, nên nhà nào cũng từng có thuyền độc mộc.

**Thuyền độc mộc** được đục từ một thân cây, hoàn toàn bằng tay và kinh nghiệm truyền đời. Với người dân, bến thuyền còn là nơi linh thiêng, có lễ cúng bến nước để cầu mưa thuận gió hoà.

Buôn Jun còn giữ nhà dài, dệt thổ cẩm, làm gốm và cồng chiêng. Khi ngồi thuyền, bạn đang dùng dịch vụ của chính người trong buôn, nên cứ hỏi giá rõ ràng rồi thong thả ngắm hồ.`,
    sources: [
      'https://mia.vn/cam-nang-du-lich/du-lich-buon-jun-dak-lak-14140',
      'https://baolamdong.vn/le-cung-ben-nuoc-ho-lak-281075.html',
      'https://baomoi.com/nha-dai-cua-nguoi-m-nong-vung-ho-lak-c55246178.epi',
    ],
  },
  {
    id: 'cong-chieng',
    title: 'Không gian văn hoá cồng chiêng Tây Nguyên',
    body: `Cồng chiêng không chỉ là nhạc cụ. Ở Tây Nguyên, tiếng cồng chiêng đi cùng các nghi lễ quan trọng của cộng đồng như cúng bến nước hay mừng lúa mới, và được xem là cầu nối giữa con người với thần linh.

UNESCO công nhận **Không gian văn hoá cồng chiêng Tây Nguyên** là Kiệt tác truyền khẩu và phi vật thể của nhân loại năm 2005, sau đó đưa vào Danh sách di sản văn hoá phi vật thể đại diện của nhân loại năm 2008. Không gian này gắn với nhiều dân tộc ở vùng Tây Nguyên, trong đó có Ê Đê và M'Nông ở Đắk Lắk.

Mỗi người đánh một chiếc chiêng, cả nhóm hoà thành một bản nhạc chung, nên cồng chiêng nói lên tinh thần gắn kết của buôn làng. Nếu gặp buổi biểu diễn, hãy đứng nghe lặng lẽ và đừng tự ý sờ vào chiêng.`,
    sources: [
      'https://ich.unesco.org/en/RL/space-of-gong-culture-of-the-central-highlands-of-viet-nam-00120',
      'https://vietnamnews.vn/life-style/1730426/dak-lak-preserves-and-promotes-the-value-of-gong-culture-heritage.html',
    ],
  },
  {
    id: 'voi',
    title: 'Voi ở Đắk Lắk: vì sao không còn cưỡi voi',
    body: `Buôn Đôn từng nổi tiếng với nghề săn bắt và thuần dưỡng voi, và voi nhà là một phần đời sống của người dân nơi đây. Nhưng đàn voi nhà ngày càng ít, phần lớn đã già, nên việc bắt voi chở khách bị coi là gây hại cho chúng.

Vì vậy Đắk Lắk đã chuyển dần sang **du lịch thân thiện với voi**. Chiến dịch "Cười cùng voi, ngừng cưỡi voi" bắt đầu ở Buôn Đôn từ năm 2023, và các lễ hội cũng bỏ các tiết mục dùng voi biểu diễn.

Nếu muốn nhìn voi, hãy chọn **tour ngắm voi ở Vườn quốc gia Yok Đôn**:
- Đi bộ vào rừng cùng người hướng dẫn, quan sát từ khoảng cách vừa phải.
- Không cưỡi, không tắm và không chạm vào voi.
- Có tour nửa ngày hoặc cả ngày, nên đặt trước.

Dịch vụ nào mời bạn ngồi lên lưng voi là dấu hiệu nên tránh.`,
    sources: [
      'https://vietnam.travel/vi/node/880',
      'https://tuoitre.vn/cuoi-voi.html',
      'https://nongnghiepmoitruong.vn/huong-toi-cham-dut-du-lich-cuoi-voi-d765870.html',
      'https://daklak.gov.vn/web/english/detail-news/-/asset_publisher/197YW4ZNXNGO/content/-smiling-with-elephants-stop-riding-elephants-elephant-friendly-tourism-in-dak-lak-/pop_up',
    ],
  },
  {
    id: 'ca-phe',
    title: 'Cà phê Buôn Ma Thuột',
    body: `Buôn Ma Thuột được gọi là **thủ phủ cà phê** của Việt Nam. Vùng đất đỏ bazan này chủ yếu trồng cà phê vối (robusta), vị đậm và hậu mạnh.

Theo nhịp mùa:
- **Cuối năm đến đầu năm sau** là mùa hái quả chín, vườn cà phê đỏ rực và nhộn nhịp. Tháng 1 bạn đi sẽ trúng mùa này.
- **Từ cuối tháng 2 đến tháng 4** cây ra hoa trắng, thơm ngát. Mỗi đợt nở chỉ kéo dài vài ngày nên chuyến tháng 1 sẽ chưa kịp thấy hoa.

Muốn hiểu thêm, hãy ghé Bảo tàng Thế giới Cà phê, hoặc ngồi một quán và gọi cà phê phin cho đúng điệu. Cà phê ở đây thường đậm, bạn có thể xin thêm đá hoặc sữa nếu thấy gắt.`,
    sources: [
      'https://mia.vn/cam-nang-du-lich/co-hen-voi-mua-hoa-ca-phe-buon-ma-thuot-no-ro-trang-doi-5599',
      'https://www.greensm.com/vn-vi/news/hoa-ca-phe',
      'https://www.greensm.com/vn-vi/news/bao-tang-the-gioi-ca-phe-buon-ma-thuot',
    ],
  },
  {
    id: 'nen-va-khong-nen',
    title: 'Nên và không nên khi vào buôn',
    body: `Buôn làng là nơi người ta sống, không phải sân khấu. Vài điều nhỏ giúp chuyến đi dễ chịu cho cả hai bên.

**Nên**
- Chào hỏi và xin phép trước khi chụp ảnh người dân, nhất là người già và trẻ em.
- Hỏi trước khi vào sân hoặc lên nhà sàn, và cởi giày nếu chủ nhà yêu cầu.
- Ăn mặc kín đáo, nói nhỏ khi ở khu mộ hoặc nơi cúng lễ.
- Nếu được mời rượu cần, hãy nhận bằng thái độ vui vẻ, nhấp thử một ngụm rồi cảm ơn. Không uống được thì nói lịch sự.
- Mua đồ thủ công hoặc dịch vụ ngay tại buôn để thu nhập ở lại với người dân.

**Không nên**
- Tự ý vào nhà, vào bếp hay phòng ngủ.
- Sờ vào cồng chiêng, đồ cúng, hoặc bước lên nơi thờ cúng.
- Xả rác hoặc bắt chước nghi lễ cho vui.
- Dùng dịch vụ bắt voi chở khách hoặc cho voi tắm, chạm.`,
    sources: [
      'https://vietnam.travel/vi/node/880',
      'https://nhandan.vn/dan-toc-e-de-post723907.html',
      'https://mia.vn/cam-nang-du-lich/du-lich-buon-jun-dak-lak-14140',
    ],
  },
];
