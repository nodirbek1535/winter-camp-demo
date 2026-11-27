const languages = ['ru', 'en', 'uz'];
const locales = { ru: 'ru-RU', en: 'en-GB', uz: 'uz-Latn-UZ' };

const messages = {
  page_title: ['Валленродское собрание · Цифровой читальный зал', 'Wallenrodt Collection · Digital Reading Room', 'Vallenrod to‘plami · Raqamli o‘quv zali'],
  pageDescription: ['Учебный прототип защищённого читального зала Валленродского собрания', 'Educational prototype of a secure reading room for the Wallenrodt Collection', 'Vallenrod to‘plami uchun himoyalangan o‘quv zalining o‘quv prototipi'],
  skip_content: ['К содержанию', 'Skip to content', 'Asosiy mazmunga o‘tish'],
  identity_label: ['Читальный зал Валленродского собрания', 'Wallenrodt Collection reading room', 'Vallenrod to‘plamining o‘quv zali'],
  collection_name: ['Валленродское собрание', 'Wallenrodt Collection', 'Vallenrod to‘plami'],
  reading_room: ['Цифровой читальный зал', 'Digital reading room', 'Raqamli o‘quv zali'],
  profile_label: ['Демо-профиль', 'Demo profile', 'Demo profil'],
  profiles_loading: ['Загрузка профилей…', 'Loading profiles…', 'Profillar yuklanmoqda…'],
  language_label: ['Язык интерфейса', 'Interface language', 'Interfeys tili'],
  logout: ['Выйти', 'Sign out', 'Chiqish'],
  nav_label: ['Разделы читального зала', 'Reading room sections', 'O‘quv zali bo‘limlari'],
  nav_catalog: ['Каталог', 'Catalogue', 'Katalog'],
  nav_reader: ['Документ', 'Document', 'Hujjat'],
  nav_trace: ['Поиск по метке', 'Mark lookup', 'Belgi bo‘yicha qidiruv'],
  nav_audit: ['Журнал', 'Audit log', 'Audit jurnali'],
  nav_integrity: ['Целостность', 'Integrity', 'Yaxlitlik'],
  demo_site: ['Учебный стенд', 'Educational demo', 'O‘quv stendi'],
  hero_lede: ['Старинные карты, книги и рукописи. Откройте каталог, чтобы познакомиться с коллекцией.', 'Early maps, books and manuscripts. Explore the catalogue to discover the collection.', 'Qadimiy xaritalar, kitoblar va qo‘lyozmalar. To‘plam bilan tanishish uchun katalogni oching.'],
  catalog_action: ['Открыть каталог', 'Explore the catalogue', 'Katalogni ochish'],
  hero_alt: ['Старинная книга в библиотеке', 'An open antique book in a library', 'Kutubxonadagi ochiq qadimiy kitob'],
  collection_intro: ['Электронная коллекция', 'Digital collection', 'Raqamli to‘plam'],
  catalog_heading: ['Каталог изданий', 'Collection catalogue', 'Nashrlar katalogi'],
  catalog_search: ['Поиск по каталогу', 'Search the catalogue', 'Katalogdan qidirish'],
  catalog_placeholder: ['Название или автор', 'Title or author', 'Nomi yoki muallifi'],
  catalog_sort: ['Сортировка', 'Sort by', 'Saralash'],
  catalog_sort_default: ['По умолчанию', 'Default', 'Standart tartib'],
  catalog_sort_title: ['По названию', 'Title', 'Nomi bo‘yicha'],
  catalog_sort_year: ['По году', 'Year', 'Yili bo‘yicha'],
  catalog_loading: ['Загрузка каталога…', 'Loading the catalogue…', 'Katalog yuklanmoqda…'],
  catalog_shelf: ['Книжная полка каталога', 'Catalogue bookshelf', 'Katalog kitob javoni'],
  shelfHint: ['Выберите корешок, чтобы посмотреть книгу.', 'Select a spine to see the book.', 'Kitobni ko‘rish uchun muqova qirrasini tanlang.'],
  shelfCount: ['На полке: {count}', 'On the shelf: {count}', 'Javonda: {count} ta'],
  shelfSelectTitle: ['Посмотреть сведения об издании «{title}»', 'View details for “{title}”', '«{title}» tafsilotlarini ko‘rish'],
  shelfBookDetail: ['Об издании', 'Book details', 'Kitob tafsilotlari'],
  reader_label: ['Читальный зал', 'Reading room', 'O‘quv zali'],
  reader_download: ['Скачать копию', 'Download a copy', 'Nusxani yuklab olish'],
  admin_label: ['Кабинет администратора', 'Administrator area', 'Administrator bo‘limi'],
  admin_role: ['Администратор', 'Administrator', 'Administrator'],
  trace_intro: ['Найдите запись о выдаче по фотографии страницы или коду копии.', 'Find a copy record using a photo of the page or the copy code.', 'Sahifa surati yoki nusxa kodi orqali nusxa yozuvini toping.'],
  trace_photo_title: ['По фотографии', 'From a photo', 'Surat orqali'],
  trace_photo_hint: ['Загрузите снимок страницы для проверки метки выдачи.', 'Upload a photo of the page to check it for a copy mark.', 'Nusxa belgisini tekshirish uchun sahifa suratini yuklang.'],
  trace_photo_label: ['Фотография документа', 'Photo of the document', 'Hujjat surati'],
  trace_photo_submit: ['Распознать код', 'Read the mark', 'Belgini o‘qish'],
  trace_try_sample: ['Проверить на образце', 'Try a sample', 'Namunada sinash'],
  trace_download_sample: ['Скачать тестовый снимок', 'Download a sample photo', 'Namunaviy suratni yuklab olish'],
  trace_code_title: ['По коду', 'From a code', 'Kod orqali'],
  trace_code_hint: ['Если известен код выдачи, введите его вручную.', 'If you know the copy code, enter it manually.', 'Nusxa kodini bilsangiz, uni qo‘lda kiriting.'],
  trace_code_label: ['Код выданной копии', 'Copy code', 'Berilgan nusxa kodi'],
  trace_code_submit: ['Найти выдачу', 'Find the copy record', 'Nusxa yozuvini topish'],
  trace_annotation: ['Метка связывает снимок с записью о выдаче. Для установления распространителя нужны дополнительные сведения.', 'The mark links the photo to a copy record. Identifying who shared the photo requires additional evidence.', 'Belgi suratni nusxa yozuvi bilan bog‘laydi. Suratni kim tarqatganini aniqlash uchun qo‘shimcha dalillar kerak.'],
  audit_title: ['Журнал доступа', 'Access log', 'Kirish jurnali'],
  audit_intro: ['Выдача копий, отказы в доступе и изменения прав.', 'Copy issuance, access denials and permission changes.', 'Berilgan nusxalar, rad etilgan so‘rovlar va ruxsat o‘zgarishlari.'],
  audit_refresh: ['Обновить журнал', 'Refresh the log', 'Jurnalni yangilash'],
  integrity_title: ['Целостность фонда', 'Collection integrity', 'Fond yaxlitligi'],
  integrity_intro: ['Сравните SHA-256 файлов, имитируйте изменение и восстановите копию.', 'Compare file SHA-256 checksums, simulate a change and restore a copy.', 'Fayllarning SHA-256 qiymatlarini solishtiring, o‘zgarishni sinang va nusxani tiklang.'],
  integrity_refresh: ['Проверить файлы', 'Verify files', 'Fayllarni tekshirish'],
  doc_admin_tab: ['Документы', 'Documents', 'Hujjatlar'],
  doc_admin_title: ['Добавить документ', 'Add a document', 'Hujjat qo‘shish'],
  doc_admin_intro: ['Загрузите PDF или изображение, заполните карточку и выберите уровень доступа.', 'Upload a PDF or image, complete its catalogue entry and choose an access level.', 'PDF yoki rasmni yuklang, katalog ma’lumotlarini kiriting va kirish darajasini tanlang.'],
  doc_title_label: ['Название', 'Title', 'Nomi'],
  doc_author_label: ['Автор', 'Author', 'Muallif'],
  doc_description_label: ['Описание', 'Description', 'Tavsif'],
  doc_classification_label: ['Уровень доступа', 'Access level', 'Kirish darajasi'],
  doc_public: ['Открытый', 'Public', 'Ochiq'],
  doc_confidential: ['Конфиденциальный', 'Confidential', 'Maxfiy'],
  doc_secret: ['Строго конфиденциальный', 'Highly confidential', 'O‘ta maxfiy'],
  doc_choose_classification: ['Выберите уровень доступа', 'Choose an access level', 'Kirish darajasini tanlang'],
  docPolicyChoose: ['Уровень определяет, кто увидит документ и как сможет его открыть.', 'The level sets who can find the document and how they can open it.', 'Daraja hujjatni kim ko‘rishi va qanday ochishi mumkinligini belgilaydi.'],
  doc_file_label: ['Файл документа', 'Document file', 'Hujjat fayli'],
  doc_file_hint: ['PDF, PNG, JPEG или WebP. До 12 МБ и 12 страниц.', 'PDF, PNG, JPEG or WebP. Up to 12 MB and 12 pages.', 'PDF, PNG, JPEG yoki WebP. 12 MB va 12 sahifagacha.'],
  doc_submit: ['Добавить в каталог', 'Add to the catalogue', 'Katalogga qo‘shish'],
  docPolicyPublic: ['Карточка появится в открытом каталоге. При просмотре и скачивании выдаётся маркированная копия.', 'The entry appears in the public catalogue. Viewing and downloading use a marked copy.', 'Kartochka ochiq katalogda ko‘rinadi. Ko‘rish va yuklab olish uchun belgili nusxa beriladi.'],
  docPolicyConfidential: ['Документ доступен для чтения с отметкой выдачи. Скачивание отключено.', 'The document is available for reading with a copy mark. Downloads are disabled.', 'Hujjatni nusxa belgisi bilan o‘qish mumkin. Yuklab olish o‘chirilgan.'],
  docPolicySecret: ['Карточку видят только пользователи с разрешением. Документ открывается в режиме фокус-чтения.', 'Only authorised users can see the entry. The document opens in focus reading mode.', 'Kartochkani faqat ruxsati bor foydalanuvchilar ko‘radi. Hujjat fokusda o‘qish rejimida ochiladi.'],
  docUploading: ['Загружаем и обрабатываем документ…', 'Uploading and processing the document…', 'Hujjat yuklanmoqda va tayyorlanmoqda…'],
  docRequiredTitle: ['Укажите название документа.', 'Enter a document title.', 'Hujjat nomini kiriting.'],
  docRequiredFile: ['Выберите файл документа.', 'Choose a document file.', 'Hujjat faylini tanlang.'],
  docPublished: ['Документ «{title}» добавлен. Страниц: {count}.', '“{title}” was added. Pages: {count}.', '«{title}» qo‘shildi. Sahifalar: {count}.'],
  docMarkedPages: ['Маркированная копия создаётся для каждой страницы.', 'A marked copy is generated for each page.', 'Har bir sahifa uchun belgili nusxa tayyorlanadi.'],
  docPublicPdf: ['Для открытых документов скачивается маркированный PDF.', 'Public documents are available to download as marked PDFs.', 'Ochiq hujjatni belgili PDF sifatida yuklab olish mumkin.'],
  docIssueCode: ['Код выдачи для администратора: {code}', 'Administrator copy code: {code}', 'Administrator uchun nusxa kodi: {code}'],
  docOpen: ['Открыть документ', 'Open the document', 'Hujjatni ochish'],
  docRefreshFailed: ['Документ добавлен. Чтобы обновить каталог, перезагрузите страницу.', 'The document was added. Reload the page to refresh the catalogue.', 'Hujjat qo‘shildi. Katalogni yangilash uchun sahifani qayta oching.'],
  demo_footnote: ['Учебный прототип с демонстрационными документами', 'Educational prototype with demo documents', 'Demo hujjatlari bilan o‘quv prototipi'],
  guestCatalog: ['Гость · публичный каталог', 'Guest · public catalogue', 'Mehmon · ochiq katalog'],
  roleGuest: ['Гость', 'Guest', 'Mehmon'],
  roleReader: ['Исследователь', 'Researcher', 'Tadqiqotchi'],
  roleAdmin: ['Администратор', 'Administrator', 'Administrator'],
  accountBlocked: ['Учётная запись заблокирована. Публичный каталог доступен.', 'This account is blocked. The public catalogue is available.', 'Hisob bloklangan. Ochiq katalogdan foydalanish mumkin.'],
  modeDownload: ['Просмотр и скачивание', 'View and download', 'Ko‘rish va yuklab olish'],
  modeRead: ['Только чтение', 'Read only', 'Faqat o‘qish'],
  modeLens: ['Фокус-чтение', 'Focus reading', 'Fokusda o‘qish'],
  modeDownloadDescription: ['Просмотр и скачивание демонстрационной копии', 'View and download a demonstration copy', 'Demo nusxani ko‘rish va yuklab olish'],
  modeReadDescription: ['Постраничный просмотр с индивидуальной меткой', 'Page-by-page viewing with a personalised mark', 'Shaxsiy belgi bilan sahifama-sahifa ko‘rish'],
  modeLensDescription: ['В каждый момент видна одна область страницы', 'One area of the page is visible at a time', 'Bir vaqtda sahifaning bitta qismi ko‘rinadi'],
  nothingFound: ['По запросу ничего не найдено.', 'No results match your search.', 'Qidiruv bo‘yicha hech narsa topilmadi.'],
  catalogEmpty: ['Карточки каталога пока недоступны.', 'Catalogue entries are unavailable.', 'Katalog kartochkalari hozircha mavjud emas.'],
  collection: ['Валленродское собрание', 'Wallenrodt Collection', 'Vallenrod to‘plami'],
  readButton: ['Читать', 'Read', 'O‘qish'],
  accessLimited: ['Доступ ограничен.', 'Access is restricted.', 'Kirish cheklangan.'],
  signInToRead: ['Войдите под учебной учётной записью.', 'Choose a demo profile to read.', 'O‘qish uchun demo profilni tanlang.'],
  demoSessionLoading: ['Загружаем демонстрационную сессию…', 'Starting the demo session…', 'Demo sessiya yuklanmoqda…'],
  documentViewer: ['Просмотр документа', 'Document viewer', 'Hujjatni ko‘rish'],
  chooseMaterial: ['Выберите доступный материал в каталоге.', 'Choose an available item in the catalogue.', 'Katalogdan ochish mumkin bo‘lgan materialni tanlang.'],
  requestDocument: ['Запрашиваем доступ к документу…', 'Requesting access to the document…', 'Hujjatga kirish so‘ralmoqda…'],
  previewAlt: ['Демонстрационная страница. {title}', 'Demonstration page. {title}', 'Demo sahifa. {title}'],
  pageOf: ['Страница {page} из {total}', 'Page {page} of {total}', '{total} sahifadan {page}-sahifa'],
  pagePrevious: ['Предыдущая', 'Previous', 'Oldingi'],
  pageNext: ['Следующая', 'Next', 'Keyingi'],
  pageNavigation: ['Навигация по страницам', 'Page navigation', 'Sahifalar bo‘yicha o‘tish'],
  imageLoading: ['Загружаем изображение…', 'Loading the image…', 'Rasm yuklanmoqda…'],
  imageUnavailable: ['Изображение сейчас недоступно.', 'The image is unavailable.', 'Rasm hozircha mavjud emas.'],
  imageInvalid: ['Сервер не вернул изображение страницы.', 'The server did not return a page image.', 'Server sahifa rasmini qaytarmadi.'],
  lensHelp: ['Перемещайте указатель или палец по странице. Клавиши со стрелками перемещают область просмотра.', 'Move the pointer or a finger across the page. Use the arrow keys to move the reading window.', 'Ko‘rsatkichni yoki barmog‘ingizni sahifa bo‘ylab suring. Ko‘rish oynasini strelka tugmalari bilan siljiting.'],
  lensTileHelp: ['Наведите курсор, коснитесь фрагмента или выберите его клавишей Tab.', 'Hover over a fragment, tap it, or select it with Tab.', 'Qismga kursorni olib boring, bosing yoki Tab bilan tanlang.'],
  lensLoad: ['Загружаем область просмотра…', 'Loading the reading window…', 'Ko‘rish oynasi yuklanmoqda…'],
  lensUnavailable: ['Область просмотра сейчас недоступна.', 'The reading window is unavailable.', 'Ko‘rish oynasi hozircha mavjud emas.'],
  lensAria: ['Страница с областью просмотра', 'Page with a movable reading window', 'Siljiydigan ko‘rish oynali sahifa'],
  lensImage: ['Область видимого текста', 'Visible area of the page', 'Sahifaning ko‘rinadigan qismi'],
  lensTileAria: ['Показать фрагмент {number} из {count}', 'Show fragment {number} of {count}', '{count} qismdan {number}-qismni ko‘rsatish'],
  lensTileAlt: ['Фрагмент {number} страницы', 'Page fragment {number}', 'Sahifaning {number}-qismi'],
  seekingCopy: ['Ищем выдачу…', 'Looking up the copy…', 'Nusxa qidirilmoqda…'],
  fieldCode: ['Код выдачи', 'Copy code', 'Nusxa kodi'],
  fieldDocument: ['Документ', 'Document', 'Hujjat'],
  fieldRecipient: ['Выдано учётной записи', 'Issued to account', 'Berilgan hisob'],
  fieldIssuedAt: ['Время выдачи', 'Time issued', 'Berilgan vaqt'],
  fieldMode: ['Режим', 'Viewing mode', 'Ko‘rish rejimi'],
  fieldCopyStatus: ['Состояние выдачи', 'Access status', 'Kirish holati'],
  traceFound: ['Выдача найдена', 'Copy record found', 'Nusxa yozuvi topildi'],
  traceLookingUp: ['Ищем выдачу {code}…', 'Looking up copy {code}…', '{code} nusxasi qidirilmoqda…'],
  traceNoRecord: ['Метка считана. В этом каталоге нет записи о выдаче {code}.', 'The mark was read, but this local catalogue has no copy record for {code}.', 'Belgi o‘qildi. Mahalliy katalogda {code} nusxasi yozuvi topilmadi.'],
  traceMultiple: ['Считано несколько меток. Выберите код для проверки.', 'Several marks were read. Choose the code you want to check.', 'Bir nechta belgi o‘qildi. Tekshirish uchun kodni tanlang.'],
  traceTryAgain: ['Повторить поиск', 'Retry lookup', 'Qayta qidirish'],
  traceAccountId: ['Идентификатор учётной записи', 'Account ID', 'Hisob identifikatori'],
  traceRole: ['Роль', 'Role', 'Rol'],
  traceAccountStatus: ['Состояние учётной записи', 'Account status', 'Hisob holati'],
  traceAccountActive: ['Активна', 'Active', 'Faol'],
  traceAccountSuspended: ['Заблокирована', 'Suspended', 'Bloklangan'],
  traceClassification: ['Уровень доступа', 'Access level', 'Kirish darajasi'],
  traceUnknownRecipient: ['Неизвестная учётная запись', 'Unknown account', 'Noma’lum hisob'],
  tracePrivacy: ['Карточка доступна администратору в этом учебном стенде. Метка указывает на запись о выдаче. Чтобы установить, кто распространил снимок, нужны дополнительные сведения.', 'This record is visible to the demo administrator. The mark points to a copy record. Identifying who shared the image requires additional evidence.', 'Bu yozuv demo administratoriga ko‘rinadi. Belgi nusxa berilgan yozuvni ko‘rsatadi. Suratni kim tarqatganini aniqlash uchun qo‘shimcha dalillar kerak.'],
  copyRevoked: ['Отозвана', 'Revoked', 'Bekor qilingan'],
  copyActive: ['Активна', 'Active', 'Faol'],
  traceLimit: ['Код связывает снимок с выдачей копии. Личность человека, сделавшего снимок, устанавливают по дополнительным сведениям.', 'The code links the photo to a copy record. Identifying who took the photo requires additional evidence.', 'Kod suratni nusxa berilgan yozuv bilan bog‘laydi. Suratni kim olganini aniqlash uchun qo‘shimcha dalillar kerak.'],
  restoreDocumentAccess: ['Вернуть доступ к документу', 'Restore document access', 'Hujjatga kirishni tiklash'],
  revokeDocumentAccess: ['Отозвать доступ к документу', 'Revoke document access', 'Hujjatga kirishni bekor qilish'],
  unblockAccount: ['Разблокировать учётную запись', 'Unblock account', 'Hisobni blokdan chiqarish'],
  blockAccount: ['Заблокировать учётную запись', 'Block account', 'Hisobni bloklash'],
  restrictionApplied: ['Ограничение доступа применено.', 'Access restriction applied.', 'Kirish cheklovi qo‘llandi.'],
  restrictionRemoved: ['Ограничение доступа снято.', 'Access restriction removed.', 'Kirish cheklovi olib tashlandi.'],
  choosePhoto: ['Выберите снимок в формате PNG, JPEG или WebP.', 'Choose a photo in PNG, JPEG or WebP format.', 'PNG, JPEG yoki WebP formatidagi suratni tanlang.'],
  sampleAlt: ['Учебный снимок с машиночитаемой меткой', 'Sample photo with a machine-readable mark', 'Mashinada o‘qiladigan belgili namunaviy surat'],
  checkingPhoto: ['Проверяем снимок…', 'Checking the photo…', 'Surat tekshirilmoqda…'],
  machineMarkFound: ['Метка выдачи считана.', 'Copy mark detected.', 'Nusxa belgisi o‘qildi.'],
  noReadableCode: ['Читаемый код не найден. Если видите его на снимке, введите вручную.', 'No readable code was found. If you can see a code in the photo, enter it manually.', 'O‘qiladigan kod topilmadi. Kod suratda ko‘rinsa, uni qo‘lda kiriting.'],
  oneCode: ['Найден код выдачи.', 'Copy code found.', 'Nusxa kodi topildi.'],
  multipleCodes: ['Найдено несколько вариантов кода. Сверьте их со снимком.', 'Several possible codes were found. Compare them with the photo.', 'Bir nechta ehtimoliy kod topildi. Ularni surat bilan solishtiring.'],
  sampleUnavailable: ['Учебный снимок недоступен.', 'The sample photo is unavailable.', 'Namunaviy surat mavjud emas.'],
  statIssued: ['Выдачи', 'Copies issued', 'Berilgan nusxalar'],
  statDenied: ['Отказы в доступе', 'Access denials', 'Rad etilgan so‘rovlar'],
  statRevoked: ['Отзывы', 'Access revocations', 'Bekor qilingan ruxsatlar'],
  auditEmpty: ['Журнал пока пуст.', 'The audit log is empty.', 'Audit jurnali hozircha bo‘sh.'],
  fieldTime: ['Время', 'Time', 'Vaqt'],
  fieldEvent: ['Событие', 'Event', 'Hodisa'],
  fieldAccount: ['Учётная запись', 'Account', 'Hisob'],
  fieldDetails: ['Детали', 'Details', 'Tafsilotlar'],
  audit_issued: ['Выдача копии', 'Copy issued', 'Nusxa berildi'],
  audit_downloaded: ['Скачивание копии', 'Copy downloaded', 'Nusxa yuklab olindi'],
  audit_denied: ['Отказ в доступе', 'Access denied', 'Kirish rad etildi'],
  audit_revoked: ['Отзыв доступа', 'Access revoked', 'Kirish bekor qilindi'],
  audit_restored: ['Восстановление доступа', 'Access restored', 'Kirish tiklandi'],
  audit_blocked: ['Блокировка учётной записи', 'Account blocked', 'Hisob bloklandi'],
  audit_unblocked: ['Разблокировка учётной записи', 'Account unblocked', 'Hisob blokdan chiqarildi'],
  audit_traced: ['Поиск выдачи', 'Copy looked up', 'Nusxa yozuvi topildi'],
  audit_imported: ['Добавление документа', 'Document added', 'Hujjat qo‘shildi'],
  'audit_integrity-alert': ['Нарушение целостности', 'Integrity mismatch', 'Yaxlitlik buzilishi'],
  'audit_file-restored': ['Восстановление файла', 'File restored', 'Fayl tiklandi'],
  audit_unknown: ['Действие', 'Action', 'Amal'],
  detailSeed: ['Учебная выдача для образца фотографии', 'Demo copy issued for the sample photo', 'Namunaviy surat uchun berilgan demo nusxa'],
  detailIssue: ['Персональная копия выдана', 'Personalised copy issued', 'Shaxsiy nusxa berildi'],
  detailDownload: ['Скачан маркированный PDF', 'Watermarked PDF downloaded', 'Belgili PDF yuklab olindi'],
  detailTrace: ['Проверена выдача для учётной записи {name}', 'Copy record checked for {name}', '{name} hisobi uchun nusxa yozuvi tekshirildi'],
  detailRevoke: ['Доступ отозван для учётной записи {name}', 'Access revoked for {name}', '{name} hisobi uchun kirish bekor qilindi'],
  detailRestore: ['Доступ восстановлен для учётной записи {name}', 'Access restored for {name}', '{name} hisobi uchun kirish tiklandi'],
  detailIntegrity: ['Контрольная сумма оригинала не совпадает', 'The original file’s checksum differs', 'Asl faylning nazorat summasi mos kelmadi'],
  detailRecovery: ['Восстановлено из проверенной копии', 'Restored from a verified backup', 'Tekshirilgan zaxira nusxadan tiklandi'],
  detailImport: ['Документ добавлен в каталог', 'Document added to the catalogue', 'Hujjat katalogga qo‘shildi'],
  integrityEmpty: ['Образцы для проверки пока недоступны.', 'No files are available to verify.', 'Tekshirish uchun fayllar hozircha mavjud emas.'],
  hashSame: ['Хеш совпадает', 'Hash matches', 'Xesh mos'],
  hashDifferent: ['Хеш отличается', 'Hash differs', 'Xesh farq qiladi'],
  hashExpected: ['Эталонный SHA-256', 'Expected SHA-256', 'Kutilgan SHA-256'],
  hashActual: ['Текущий SHA-256', 'Current SHA-256', 'Joriy SHA-256'],
  simulateChange: ['Сымитировать изменение', 'Simulate a change', 'O‘zgarishni taqlid qilish'],
  restoreSample: ['Восстановить образец', 'Restore sample', 'Namunani tiklash'],
  requestFailed: ['Запрос не выполнен ({status}).', 'The request failed ({status}).', 'So‘rov bajarilmadi ({status}).'],
  connectionError: ['Не удалось подключиться к учебному стенду.', 'Could not connect to the demo.', 'Demo stendga ulanib bo‘lmadi.'],
  error_too_large: ['Файл превышает допустимый размер.', 'The file exceeds the size limit.', 'Fayl ruxsat etilgan hajmdan katta.'],
  error_bad_json: ['Не удалось обработать данные запроса.', 'The request data could not be read.', 'So‘rov ma’lumotlarini o‘qib bo‘lmadi.'],
  error_unknown_book: ['Издание не найдено.', 'The item was not found.', 'Nashr topilmadi.'],
  error_admin_required: ['Требуется роль администратора.', 'Administrator access is required.', 'Administrator huquqi talab qilinadi.'],
  error_recognition_busy: ['Дождитесь окончания текущего распознавания.', 'Wait for the current photo check to finish.', 'Joriy surat tekshiruvi tugashini kuting.'],
  error_local_only: ['Стенд доступен только локально.', 'The demo is available locally.', 'Demo stendga mahalliy kirish mumkin.'],
  error_invalid_url: ['Некорректный адрес.', 'The address is invalid.', 'Manzil noto‘g‘ri.'],
  error_invalid_origin: ['Отправьте запрос со страницы стенда.', 'Send the request from the demo page.', 'So‘rovni demo sahifasidan yuboring.'],
  error_not_found: ['Запрошенный ресурс не найден.', 'The requested resource was not found.', 'So‘ralgan resurs topilmadi.'],
  error_unknown_account: ['Неизвестная учебная роль.', 'Unknown demo profile.', 'Demo profil topilmadi.'],
  error_access_denied: ['Доступ ограничен.', 'Access is restricted.', 'Kirish cheklangan.'],
  error_copy_denied: ['Копия недоступна для просмотра.', 'This copy is unavailable.', 'Bu nusxani ko‘rish imkoni yo‘q.'],
  error_mode_denied: ['Запрошенный режим закрыт для этого издания.', 'This viewing mode is unavailable for the item.', 'Bu nashr uchun mazkur ko‘rish rejimi mavjud emas.'],
  error_integrity_mismatch: ['Копия недоступна до проверки оригинала.', 'The copy is unavailable until the original has been verified.', 'Asl fayl tekshirilgunga qadar nusxani ochib bo‘lmaydi.'],
  error_bad_code: ['Введите код в формате VC-123456.', 'Enter a code in the format VC-123456.', 'Kodni VC-123456 shaklida kiriting.'],
  error_unknown_copy: ['Код не найден в журнале выдач.', 'The code was not found in the copy log.', 'Nusxalar jurnalida kod topilmadi.'],
  error_bad_access: ['Выберите читателя и действие.', 'Choose a reader and an action.', 'O‘quvchi va amalni tanlang.'],
  error_backup_mismatch: ['Резервная копия не прошла проверку.', 'The backup failed verification.', 'Zaxira nusxa tekshiruvdan o‘tmadi.'],
  error_bad_integrity_action: ['Неизвестное действие.', 'Unknown action.', 'Noma’lum amal.'],
  error_invalid_image: ['Поддерживаются изображения PNG, JPEG и WebP.', 'Supported image formats are PNG, JPEG and WebP.', 'PNG, JPEG va WebP rasm formatlari qo‘llanadi.'],
  error_ocr_unavailable: ['Не удалось распознать фото. Попробуйте PNG или JPG либо введите код вручную.', 'The photo could not be read. Try a PNG or JPEG image, or enter the code manually.', 'Suratni o‘qib bo‘lmadi. PNG yoki JPEG formatini sinab ko‘ring yoki kodni qo‘lda kiriting.'],
  error_sample_unavailable: ['Учебный снимок недоступен.', 'The sample photo is unavailable.', 'Namunaviy surat mavjud emas.'],
  error_bad_document: ['Проверьте название и другие поля документа.', 'Check the title and the other document fields.', 'Nomi va hujjatning boshqa maydonlarini tekshiring.'],
  error_bad_classification: ['Выберите допустимый уровень доступа.', 'Choose a valid access level.', 'Mavjud kirish darajalaridan birini tanlang.'],
  error_invalid_upload: ['Не удалось открыть файл. Выберите PDF, PNG, JPEG или WebP.', 'The file could not be opened. Choose a PDF, PNG, JPEG or WebP file.', 'Faylni ochib bo‘lmadi. PDF, PNG, JPEG yoki WebP faylini tanlang.'],
  error_pdf_unavailable: ['Обработка PDF недоступна. Попробуйте загрузить изображение.', 'PDF processing is unavailable. Try uploading an image.', 'PDFni qayta ishlash hozircha mavjud emas. Rasm yuklab ko‘ring.'],
  error_too_many_pages: ['В PDF должно быть не больше 12 страниц.', 'The PDF must contain 12 pages or fewer.', 'PDF 12 sahifadan oshmasligi kerak.'],
  error_upload_busy: ['Дождитесь завершения обработки предыдущего документа.', 'Wait for the previous document to finish processing.', 'Oldingi hujjatni qayta ishlash yakunlanishini kuting.'],
  error_upload_failed: ['Не удалось добавить документ. Повторите попытку.', 'The document could not be added. Try again.', 'Hujjatni qo‘shib bo‘lmadi. Qayta urinib ko‘ring.'],
};

const demoNames = {
  'reader-anna': ['Анна Орлова', 'Anna Orlova', 'Anna Orlova'],
  'reader-max': ['Максим Волков', 'Maxim Volkov', 'Maksim Volkov'],
  admin: ['Хранитель фонда', 'Collection custodian', 'Fond saqlovchisi'],
};

let language = 'ru';
try {
  const saved = localStorage.getItem('wallenrodt-language');
  if (languages.includes(saved)) language = saved;
} catch { /* The interface also works without browser storage. */ }

const bindings = new WeakMap();
const localizedValue = (value) => typeof value === 'function' ? value() : value;
const translated = (variants) => variants[languages.indexOf(language)] || variants[0];

export function getLanguage() { return language; }
export function getLocale() { return locales[language]; }
export function hasMessage(key) { return Object.hasOwn(messages, key); }

export function t(key, replacements = {}) {
  const value = hasMessage(key) ? translated(messages[key]) : key;
  return value.replace(/\{(\w+)\}/g, (placeholder, name) => localizedValue(replacements[name]) ?? placeholder);
}

export function msg(key, replacements) {
  return () => t(key, replacements);
}

export function bindText(node, value, attribute) {
  const property = attribute || 'textContent';
  let entries = bindings.get(node);
  if (typeof value === 'function') {
    if (!entries) {
      entries = new Map();
      bindings.set(node, entries);
      node.dataset.localized = '';
    }
    entries.set(property, value);
  } else if (entries) {
    entries.delete(property);
  }
  updateText(node, value, property);
}

function updateText(node, value, property) {
  const text = localizedValue(value) ?? '';
  if (property === 'textContent') node.textContent = text;
  else node.setAttribute(property, text);
}

export function localizeDocument() {
  document.documentElement.lang = language;
  document.title = t('page_title');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('pageDescription'));
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const attribute of ['placeholder', 'aria-label', 'title', 'alt']) {
    const keyAttribute = `data-i18n-${attribute}`;
    for (const node of document.querySelectorAll(`[${keyAttribute}]`)) node.setAttribute(attribute, t(node.getAttribute(keyAttribute)));
  }
  for (const node of document.querySelectorAll('[data-localized]')) {
    for (const [property, value] of bindings.get(node) || []) updateText(node, value, property);
  }
}

export function setLanguage(next) {
  if (!languages.includes(next)) return;
  language = next;
  try { localStorage.setItem('wallenrodt-language', next); } catch { /* Storage is optional. */ }
  localizeDocument();
}

export function bookField(book, field) {
  return book.translations?.[language]?.[field] ?? book[field];
}

export function displayName(id, name) {
  const variants = demoNames[id];
  if (!variants || (name && name !== variants[0])) return name;
  return translated(variants);
}
