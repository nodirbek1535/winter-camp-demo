export const accounts = [
  { id: 'reader-anna', name: 'Анна Орлова', role: 'reader' },
  { id: 'reader-max', name: 'Максим Волков', role: 'reader' },
  { id: 'admin', name: 'Хранитель фонда', role: 'admin' },
];

export const books = [
  {
    id: 'atlas', title: 'Малый атлас Балтики', author: 'Иоганн Ремер', year: 1648,
    place: 'Амстердам', description: 'Береговые линии, морские пути и знаки из учебной реконструкции старинного атласа.',
    mode: 'download', tag: 'Открытый фонд', theme: 'teal', heading: 'ATLAS MARIS BALTICI', imprint: 'AMSTELODAMI · MDCXLVIII',
    translations: {
      en: { title: 'Small Atlas of the Baltic', author: 'Johann Remer', place: 'Amsterdam', description: 'Coastlines, sea routes and symbols from an educational reconstruction of an old atlas.', tag: 'Open collection' },
      uz: { title: 'Boltiqning kichik atlasi', author: 'Iogann Remer', place: 'Amsterdam', description: 'Qadimiy atlasning o‘quv rekonstruksiyasi. Unda sohil chiziqlari, dengiz yo‘llari va belgilar tasvirlangan.', tag: 'Ochiq fond' },
    },
    folios: [
      ['Ora maritima', 'The coastline begins near a shallow bay.', 'A narrow road leads to the old quay.'],
      ['Tabula portuum', 'Three harbour lights guide the passage.', 'Soundings are recorded in the margin.'],
      ['Ventorum ordo', 'West winds prevail late in the season.', 'The chart marks two sheltered roads.'],
      ['Insula septima', 'An island with a low and rocky shore.', 'A chapel appears beyond the landing.'],
      ['Mare Balticum', 'The middle sea lies between two capes.', 'Depths decrease toward the sandbanks.'],
      ['Flumen orientale', 'A river divides below the timber bridge.', 'Small boats pass at high water.'],
      ['Signa nautica', 'An anchor denotes a sheltered harbour.', 'A circle marks an uncertain sounding.'],
      ['Itinerarium', 'The southern course follows the coast.', 'The return route crosses open water.'],
      ['Colophon', 'This plate was made for instruction.', 'Scale and distances are illustrative.'],
    ],
  },
  {
    id: 'flora', title: 'Северный гербарий', author: 'Мария Линден', year: 1672,
    place: 'Кёнигсберг', description: 'Учебная реконструкция ботанических наблюдений с краткими описаниями листьев и цветов.',
    mode: 'read', tag: 'Ограниченный фонд', theme: 'plum', heading: 'HERBARIUM BOREALE', imprint: 'REGIOMONTI · MDCLXXII',
    translations: {
      en: { title: 'Northern Herbarium', author: 'Maria Linden', place: 'Königsberg', description: 'An educational reconstruction of botanical observations with short descriptions of leaves and flowers.', tag: 'Restricted collection' },
      uz: { title: 'Shimoliy gerbariy', author: 'Mariya Linden', place: 'Kyonigsberg', description: 'Barg va gullarning qisqa tavsiflarini o‘z ichiga olgan botanik kuzatuvlar rekonstruksiyasi.', tag: 'Cheklangan fond' },
    },
    folios: [
      ['Folia prima', 'Leaves were gathered at dawn.', 'The specimen shows a serrated edge.'],
      ['Silva umbrata', 'The shaded grove retains moisture.', 'Mosses spread across the old stones.'],
      ['Prata humida', 'The meadow floods each spring.', 'Pale stems bend toward the stream.'],
      ['Radix brevis', 'The root divides into fine threads.', 'The sample was pressed on linen.'],
      ['Flores boreales', 'Five petals form an even crown.', 'The drawing preserves their spacing.'],
      ['Margines folii', 'A second leaf is slightly wider.', 'Both specimens share a central vein.'],
      ['Ager apertus', 'The ridge is open to the north.', 'Only low shrubs grow above the path.'],
      ['Annus florendi', 'The first blossom appeared in May.', 'The final specimen dried in August.'],
      ['Notae auctoris', 'Colour was noted before pressing.', 'The sheet is an educational facsimile.'],
    ],
  },
  {
    id: 'ledger', title: 'Записи хранителя', author: 'Автор неизвестен', year: 1694,
    place: 'Кёнигсберг', description: 'Модель рукописной книги поступлений. Детали доступны по фрагментам в режиме лупы.',
    mode: 'lens', tag: 'Особый фонд', theme: 'ochre', heading: 'LIBER CUSTODIS', imprint: 'REGIOMONTI · MDCXCIV',
    translations: {
      en: { title: 'The Custodian’s Records', author: 'Unknown author', place: 'Königsberg', description: 'A model of a handwritten accession register. Use the reading lens to view the details.', tag: 'Special collection' },
      uz: { title: 'Fond saqlovchisining qaydlari', author: 'Muallif noma’lum', place: 'Kyonigsberg', description: 'Qo‘lyozma kirim daftarining namunasi. Tafsilotlar lupa rejimida ko‘rinadi.', tag: 'Maxsus fond' },
    },
    folios: [
      ['Initium', 'On Monday the west cabinet was sealed.', 'The keeper entered the key in the log.'],
      ['Registrum', 'Six volumes arrived from the bindery.', 'Each spine carries a paper label.'],
      ['Donatio', 'A traveller donated a small almanac.', 'The inscription is dated in late May.'],
      ['Memoria', 'A torn leaf was returned to its volume.', 'The repair is visible near the gutter.'],
      ['Capsa media', 'An empty space was left for the atlas.', 'Its shelf mark is written in brown ink.'],
      ['Codex parvus', 'A narrow ledger was wrapped in linen.', 'It was stored with the older accounts.'],
      ['Custodia', 'The evening inspection began at dusk.', 'The seal was found complete.'],
      ['Indices', 'Entries were copied into two indexes.', 'One follows the date of arrival.'],
      ['Clausula', 'The final leaf was kept deliberately blank.', 'These entries are entirely fictional.'],
    ],
  },
];

export function originalText(book) {
  return JSON.stringify({ heading: book.heading, imprint: book.imprint, folios: book.folios }, null, 2) + '\n';
}
