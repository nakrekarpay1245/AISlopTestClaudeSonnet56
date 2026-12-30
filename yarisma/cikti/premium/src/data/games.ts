import mapping from './eslesme.json';
import scores from './puanlar.json';

const recordingOrder = [
  {number: 1, file: '01-ay-sarmali.mp4'},
  {number: 2, file: '02-kintsugi.mp4'},
  {number: 3, file: '03-sir.mp4'},
  {number: 4, file: '04-kuyrukyildizi.mp4'},
  {number: 5, file: '05-pelagic.mp4'},
  {number: 6, file: '06-yildiz-yilani.mp4'},
  {number: 7, file: '07-sumi.mp4'},
  {number: 8, file: '08-abis.mp4'},
  {number: 9, file: '09-yilan-loop.mp4'},
  {number: 10, file: '10-yanki.mp4'},
];

export type Game = {
  number: number;
  file: string;
  thumb: string;
  game: string;
  model: string;
  logo: string;
  folder: number;
  total: number;
  rank: number;
};

export const GAMES: Game[] = recordingOrder.map(({number, file}) => {
  const entry = mapping.eslesmeler.find((item) => item.kayit === file);
  if (!entry) throw new Error(`Eşleşme bulunamadı: ${file}`);
  const score = scores.oyunlar.find((item) => item.klasor === entry.klasor);
  const rank = scores.siralama.find((item) => item.klasor === entry.klasor);
  if (!score || !rank) throw new Error(`Kilitli sonuç bulunamadı: ${file}`);
  return {
    number,
    file,
    thumb: `recordings/thumbs/clean/${file.replace('.mp4', '.jpg')}`,
    game: entry.oyun,
    model: entry.model,
    logo: `model-logolari/${entry.logo}`,
    folder: entry.klasor,
    total: score.toplam,
    rank: rank.sira,
  };
});

export const LOCKED_RANKING = [...scores.siralama].sort((a, b) => a.sira - b.sira);
