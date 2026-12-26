/** Một cách ghi thời lượng ở mọi nơi: "1 giờ 30", không "1,5 giờ". */
import guide from '../content/guide.json';
import details from './placeDetails.json';
import places from './places.json';

it.each([['places.json', places], ['placeDetails.json', details], ['guide.json', guide]])('%s writes no decimal hours', (_, data) => {
  expect(JSON.stringify(data).match(/[^"]{0,30}\d,\d+ ?(giờ|tiếng)/g)).toBeNull();
});
