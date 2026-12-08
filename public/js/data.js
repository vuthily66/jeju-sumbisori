// 제주 숨비소리길 안내 데이터 (구좌읍 하도리·세화리, 해녀박물관 출발 순환 코스)
// 출처: 제주해녀박물관 숨비소리길 공식 코스 안내 (https://www.jeju.go.kr/haenyeo/sumbi/course.htm), 비짓제주, 언론 기사 — README 참고
// ⚠️ 운영 전 현지 안내판·해녀박물관 공식 자료로 내용과 좌표를 반드시 확인하세요.
// lat/lng: 해녀박물관만 비짓제주 좌표이고, 나머지는 모두 지도에서 어림한 '대략 위치'(approx: true)입니다 (오차 200~400m 가능).
//   현장 GPS나 지도 앱으로 확인해 좌표를 고친 뒤 approx 를 지우세요. 스탬프(20m 판정)도 그 뒤에야 정확해집니다.
// 분류 id 는 화면 색(app.css 의 .cat-*)을 그대로 쓰려고 성읍 앱의 id 를 재사용합니다:
//   culture=해녀문화 · fortress=역사유적 · gov=신앙 · house=마을생활 · nature=밭담·자연

window.VILLAGE = {
  name: '숨비해안로', // 앱(서비스) 이름. 실제 탐방로 이름은 숨비소리길
  address: '제주특별자치도 제주시 구좌읍 해녀박물관길 26 (제주해녀박물관 출발)',
  center: { lat: 33.5245, lng: 126.878 }, // 코스 중심 근사값 (지도 중심 · '마을 안에 있나' 판정용)
  origin: { lat: 33.52428, lng: 126.86291 }, // 출발점 = 제주해녀박물관. 마을 밖일 때 길찾기·거리 계산의 기준
  summary:
    '해녀들이 물질과 밭일을 하러 오가던 길을 이은 약 5.6km의 순환 트레킹 코스입니다. 2018년 12월, 제주해녀문화의 유네스코 인류무형문화유산 등재 2주년에 맞춰 열렸습니다. ' +
    '해녀박물관에서 출발해 밭담길, 별방진, 불턱, 포구, 해신당을 지나 다시 박물관으로 돌아옵니다.',
};

window.CATEGORIES = [
  { id: 'all', label: '전체' },
  { id: 'culture', label: '해녀문화' },
  { id: 'fortress', label: '역사유적' },
  { id: 'gov', label: '신앙' },
  { id: 'house', label: '마을생활' },
  { id: 'nature', label: '밭담·자연' },
];

window.SPOTS = [
  {
    id: 'museum',
    name: '제주해녀박물관',
    category: 'culture',
    emoji: '🤿',
    short: '해녀의 삶과 항일운동을 만나는 숨비소리길 출발점',
    narration:
      '숨비소리길의 출발점, 제주해녀박물관입니다. 2006년에 문을 연 이곳에는 해녀의 역사와 생활 풍습, 무속 신앙, 공동체 문화가 전시되어 있습니다. ' +
      '박물관 입구의 기념탑은 1932년 해녀항일운동 때 해녀들이 모였던 자리에 세워졌습니다. 일제의 수탈에 맞서 하도리와 세화리 해녀들이 앞장선, 우리나라 최대 규모의 여성 항일운동이었습니다. ' +
      '3층 전망대에 오르면 이제부터 걸을 세화 바다가 한눈에 들어옵니다.',
    detail: '해녀의 역사·생활·신앙·공동체를 전시하는 박물관으로, 입구에 해녀항일운동기념탑이 있습니다. 관람 09:00~18:00, 매주 월요일 휴관 (공식 사이트 기준).',
    duration: 50,
    lat: 33.52428, lng: 126.86291, // 비짓제주 좌표
    image: 'img/spots/museum.jpg',
    credit: '사진: Vanbasten 23 · CC BY-SA 3.0 · Wikimedia Commons',
    videos: ['sumbiTrail'],
  },
  {
    id: 'samsindang',
    name: '삼신당 (여씨할망당)',
    category: 'gov',
    emoji: '⛩️',
    short: '면수동 금산 동산에 자리한 마을 신당',
    narration:
      '이곳은 면수동 한가운데, 금산이라고 부르는 작은 동산에 있는 삼신당입니다. 여씨할망당, 금산당이라고도 부릅니다. ' +
      '여씨할망 신위를 모시고, 해마다 정월대제와 영등맞이, 백중, 시만국대제 같은 제를 지내 왔습니다. ' +
      '제주 사람들은 바다와 밭에서의 안녕을 마을 신당에 빌었습니다. 지금도 신앙이 이어지는 곳이니 조용히 둘러봐 주세요.',
    detail: '여씨할망 신위를 모시는 마을 신당으로, 정월대제·영등맞이·백중 등의 제를 지냅니다.',
    duration: 5,
    lat: 33.5215, lng: 126.868, approx: true,
  },
  {
    id: 'paengnamu',
    name: '면수동 마을회관 팽나무',
    category: 'house',
    emoji: '🌳',
    short: '마을 사람들이 모여 쉬던 폭낭 쉼터',
    narration:
      '마을회관 앞의 큰 나무들은 팽나무, 제주말로 폭낭입니다. 태풍과 찬 바람에 강해서 제주에서는 마을 삼거리나 사거리에 즐겨 심었습니다. ' +
      '여름이면 그늘 아래 모여 쉬고, 서로 일을 거들어 주는 수눌음, 곧 품앗이를 의논하던 마을의 쉼터였습니다. ' +
      '바람 부는 쪽으로 휘어진 가지를 보며 이 나무가 견뎌 온 바닷바람을 느껴 보세요.',
    detail: '바람에 강해 마을 길목에 심던 팽나무(폭낭) 쉼터로, 수눌음(품앗이) 문화가 이어지던 자리입니다.',
    duration: 5,
    lat: 33.5225, lng: 126.8705, approx: true,
  },
  {
    id: 'batdam',
    name: '밭담길',
    category: 'nature',
    emoji: '🪨',
    short: '검은 현무암 돌담이 밭을 감싸며 이어지는 길',
    narration:
      '지금부터는 밭담길입니다. 면수동 사거리에서 별방진까지 약 2킬로미터 동안 검은 현무암 돌담이 밭을 둘러싸며 이어집니다. ' +
      '해녀들은 바다에 나가지 않는 날이면 이 밭에서 일했습니다. 물질과 밭일을 함께 하며 살림을 꾸렸던 것이지요. ' +
      '돌 사이 틈으로 바람이 빠져나가기 때문에 돌담은 거센 바람에도 무너지지 않고, 흙이 날아가는 것도 막아 줍니다.',
    detail: '면수동 사거리부터 별방진까지 약 2km 이어지는 돌담 밭길입니다. 해녀들이 밭일을 하러 오가던 길입니다.',
    duration: 30,
    lat: 33.523, lng: 126.882, approx: true, // 길 중간점
    image: 'img/spots/batdam.jpg',
    credit: '사진: 세화 일대의 밭담 — Sgroey · CC BY-SA 4.0 · Wikimedia Commons',
  },
  {
    id: 'byeolbangjin',
    name: '별방진',
    category: 'fortress',
    emoji: '🏯',
    short: '왜구를 막으려 1510년에 쌓은 돌 성',
    narration:
      '눈앞의 돌 성곽이 별방진입니다. 1510년, 조선 중종 때 제주목사 장림이 우도 근처 바다에 자주 나타나던 왜구를 막으려고 김녕에 있던 방호소를 이곳으로 옮겨 쌓았습니다. ' +
      '둘레는 약 1천 미터, 높이는 3.5미터 정도로, 동서로 길쭉한 타원 모양이며 문이 세 개 있었습니다. ' +
      '별방은 하도리의 옛 이름입니다. 성벽에 올라 하도 바다를 바라보며, 바다를 지키던 사람들의 시선을 따라가 보세요. 1973년 제주도 기념물로 지정되었습니다.',
    detail: '1510년 왜구 방어를 위해 쌓은 진성으로 둘레 약 1,008m, 높이 약 3.5m입니다. 제주도 기념물 제24호.',
    duration: 20,
    lat: 33.5235, lng: 126.894, approx: true,
    image: 'img/spots/byeolbangjin.jpg',
    credit: '사진: 제주특별자치도(2021) · 공공누리 제1유형 · kogl.or.kr',
  },
  {
    id: 'mudumanggae',
    name: '무두망개 (갯담)',
    category: 'culture',
    emoji: '🐟',
    short: '밀물에 든 물고기를 썰물 때 가두는 돌그물',
    narration:
      '바닷가에 둥글게 쌓인 돌담이 보이시나요? 무두망개라고 부르는 갯담, 다른 말로 원담입니다. ' +
      '밀물 때 물고기가 돌담 안으로 들어왔다가, 썰물이 되면 물이 빠져나가면서 물고기만 갇히게 됩니다. 바다에 친 돌로 만든 그물인 셈입니다. ' +
      '하도리 서문동의 무두망개는 돌을 두 겹으로 쌓은 둥근 모양이 잘 남아 있습니다.',
    detail: '밀물·썰물을 이용해 물고기를 가두는 전통 돌그물(원담)입니다. 겹담으로 쌓은 둥근 모양이 잘 남아 있습니다.',
    duration: 5,
    lat: 33.526, lng: 126.887, approx: true,
    image: 'img/spots/ref-wondam.jpg', refPhoto: true,
    credit: '참고 사진: 한림읍 귀덕리의 원담 (이곳 무두망개 아님) — 제주특별자치도(2020) · 공공누리 제1유형 · kogl.or.kr',
  },
  {
    id: 'bosikoji',
    name: '서동 보시코지 불턱',
    category: 'culture',
    emoji: '🔥',
    short: '해녀들이 옷을 갈아입고 불을 쬐던 큰 돌담 쉼터',
    narration:
      '이곳은 보시코지 불턱입니다. 불턱은 해녀들이 물질하기 전후에 옷을 갈아입고, 불을 피워 언 몸을 녹이던 바닷가의 돌담 공간입니다. ' +
      '불턱은 단순한 쉼터가 아니었습니다. 선배 해녀가 후배에게 물질 기술과 바다밭 정보를 알려 주고, 마을 바다의 일을 함께 정하던 해녀 공동체의 자리였습니다. ' +
      '보시코지 불턱은 규모가 크고, 직사각형 안을 둘로 나누던 담이 남아 있습니다.',
    detail: '규모가 큰 돌담형 불턱으로 내부를 둘로 나누던 담이 남아 있습니다. 불턱은 지금 제주에 30여 곳이 남아 있습니다.',
    duration: 5,
    lat: 33.5265, lng: 126.883, approx: true,
    image: 'img/spots/ref-bulteok.jpg', refPhoto: true,
    credit: '참고 사진: 해녀박물관의 불턱 재현 전시 (이곳 보시코지 불턱 아님) — 제주특별자치도(2020) · 공공누리 제1유형 · kogl.or.kr',
    videos: ['bulteok'],
  },
  {
    id: 'mojindari',
    name: '모진다리 불턱',
    category: 'culture',
    emoji: '🫧',
    short: '지금도 해녀들이 불을 쬐는 살아 있는 불턱',
    narration:
      '모진다리 불턱은 지금도 해녀들이 불을 쬐는 곳입니다. 입구에 쌓은 1.2미터 높이의 돌담이 바닷바람을 막아 줍니다. ' +
      '제주에 남은 인공 불턱 가운데서도 잘 만든 곳으로 꼽힙니다. ' +
      '물질을 마치고 물 위로 올라온 해녀가 참았던 숨을 휘파람처럼 내쉬는 소리를 숨비소리라고 합니다. 이 길의 이름도 바로 그 소리에서 왔습니다. 해녀분들이 계시면 방해되지 않게 멀리서 지켜봐 주세요.',
    detail: '해녀들이 지금도 이용하는 불턱으로, 입구의 1.2m 돌담이 바람을 막습니다.',
    duration: 5,
    lat: 33.5268, lng: 126.88, approx: true,
    image: 'img/spots/ref-bulteok2.jpg', refPhoto: true,
    credit: '참고 사진: 해녀박물관의 불턱 재현 전시 (이곳 모진다리 불턱 아님) — 제주특별자치도(2020) · 공공누리 제1유형 · kogl.or.kr',
    videos: ['bulteok'],
  },
  {
    id: 'seongchang',
    name: '서동 성창',
    category: 'house',
    emoji: '⛵',
    short: '테우와 작은 배를 대던 옛 포구',
    narration:
      '이곳은 서동 성창, 작은 배를 대던 옛 포구입니다. 제주 사람들은 통나무를 엮은 뗏목인 테우나 작은 배를 이곳에 댔습니다. ' +
      '서동 성창은 자연 수로를 그대로 살린 원래 모습이 잘 남아 있어 보기 드문 곳입니다. ' +
      '물이 드나드는 길을 따라 돌을 어떻게 쌓았는지 살펴보세요.',
    detail: '테우와 작은 배를 대던 소규모 포구로, 자연 수로를 살린 원형이 잘 보존되어 있습니다.',
    duration: 5,
    lat: 33.5272, lng: 126.875, approx: true,
    image: 'img/spots/ref-pogu.jpg', refPhoto: true,
    credit: '참고 사진: 제주의 옛 포구 (이곳 서동 성창 아님) — 제주특별자치도(2020) · 공공누리 제1유형 · kogl.or.kr',
  },
  {
    id: 'hwanhae',
    name: '환해장성',
    category: 'fortress',
    emoji: '🧱',
    short: '섬 둘레를 따라 쌓은 해안 돌 성담',
    narration:
      '바닷가를 따라 길게 이어진 이 돌담이 환해장성입니다. 고려 때 삼별초에 대비해 처음 쌓았고, 조선 시대에는 왜구를 막으려고 다시 고쳐 쌓았습니다. ' +
      '바다를 두르고 있는 긴 성이라는 뜻처럼, 한때 제주 섬 둘레 약 300리에 걸쳐 이어졌다고 합니다. ' +
      '별방진과 환해장성, 두 성을 함께 보면 이 바다가 오랫동안 지켜야 할 국경이었음을 알 수 있습니다.',
    detail: '고려 시대에 처음 쌓고 조선 시대에 고쳐 쌓은 해안 방어용 성담입니다.',
    duration: 5,
    lat: 33.527, lng: 126.872, approx: true,
    image: 'img/spots/ref-hwanhae.jpg', refPhoto: true,
    credit: '참고 사진: 이웃 행원리의 환해장성 (이곳 하도리 환해장성 아님) — 제주특별자치도(2021) · 공공누리 제1유형 · kogl.or.kr',
  },
  {
    id: 'talui',
    name: '면수동 해녀탈의장',
    category: 'culture',
    emoji: '👘',
    short: '불턱의 역할을 이어받은 현대식 해녀 쉼터',
    narration:
      '이 건물은 해녀탈의장입니다. 1985년 무렵 제주도가 마을마다 세운 현대식 탈의장으로, 따뜻한 물로 씻고 옷을 갈아입을 수 있습니다. ' +
      '불턱이 하던 일, 곧 함께 쉬고 회의하고 작업을 나누는 해녀 공동체의 역할을 이제는 이곳이 이어 가고 있습니다. ' +
      '해녀분들의 일터이니 안으로 들어가거나 사진을 찍을 때는 꼭 허락을 구해 주세요.',
    detail: '1985년 무렵 설치된 현대식 해녀 탈의장으로, 불턱을 이어 회의·작업 공간으로 쓰입니다.',
    duration: 5,
    lat: 33.5268, lng: 126.869, approx: true,
    image: 'img/spots/ref-haenyeo.jpg', refPhoto: true,
    credit: '참고 사진: 물질하러 나가는 해녀들 (이곳 탈의장 아님) — 제주특별자치도(2020) · 공공누리 제1유형 · kogl.or.kr',
  },
  {
    id: 'halmangdang',
    name: '갯것할망당',
    category: 'gov',
    emoji: '🌊',
    short: '해녀들이 바다의 안녕을 빌던 해신당',
    narration:
      '세화리 바닷가의 갯것할망당입니다. 갯것은 바닷가에서 나는 해산물을 뜻합니다. 해녀와 어부들이 바다에서의 안전과 풍요를 빌던 해신당입니다. ' +
      '매달 7일, 17일, 27일에 제를 지내는 일뤳당 계열의 당으로, 해안이 매립되면서 지금 자리로 옮겨 왔습니다. ' +
      '해녀들은 바다의 신을 맞는 요왕맞이 때 이곳을 찾습니다. 신앙의 공간이니 제물이나 돌을 만지지 말아 주세요.',
    detail: '매월 7·17·27일에 제를 지내는 해신당으로, 해녀들이 요왕맞이 때 찾는 곳입니다.',
    duration: 5,
    lat: 33.5262, lng: 126.8605, approx: true,
  },
  {
    id: 'doguritong',
    name: '도구리통 (용천수)',
    category: 'house',
    emoji: '💧',
    short: '모래바닥에서 솟는 쌍둥이 용천수 물통',
    narration:
      '마지막 지점, 도구리통입니다. 모래바닥에서 솟아오르는 맑은 물, 곧 용천수를 가두어 쓰던 쌍둥이 같은 두 물통입니다. ' +
      '길가 쪽은 여자물통, 바다 쪽은 남자물통으로 나누어 썼습니다. 밀물이 가득 차면 바닷물에 잠기기 때문에 썰물 때 와야 제대로 볼 수 있습니다. ' +
      '물이 귀한 화산섬 제주에서 용천수는 마을 살림의 중심이었습니다. 이제 해녀박물관으로 돌아가며 숨비소리길을 마무리합니다.',
    detail: '길가 쪽 여자물통, 바다 쪽 남자물통으로 나뉜 용천수입니다. 만조 때는 잠기니 간조 무렵에 보세요.',
    duration: 5,
    lat: 33.5258, lng: 126.8618, approx: true,
    image: 'img/spots/sehwa-sea.jpg',
    credit: '사진: 해녀박물관 전망대에서 본 세화 바다 — Sgroey · CC BY-SA 4.0 · Wikimedia Commons',
  },
];

// 명소 화면의 '영상으로 보기' (유튜브 공식 채널 영상을 퍼가기 플레이어로 재생, 파일은 앱에 넣지 않음)
window.VIDEOS = {
  sumbiTrail: {
    yt: 'SUYOwupF7XM', min: 7, by: '해녀박물관 (HAENYEO MUSEUM)',
    ko: '제주 숨비소리길 (영어 자막)', en: 'Jeju Sumbisori Trail (English subtitles)', zh: '济州 Sumbisori 小路（英文字幕）', ja: '済州スムビソリの道（英語字幕）', vi: 'Đường Sumbisori Jeju (phụ đề tiếng Anh)',
  },
  bulteok: {
    yt: 'Y1D_MMn4UNw', min: 4, by: '해녀박물관',
    ko: '숨비소리 — 해녀박물관 불턱 영상', en: 'Sumbisori — bulteok film from the Haenyeo Museum', zh: '海女的呼吸声——海女博物馆“不特”影像', ja: 'スムビソリ — 海女博物館のプルトク映像', vi: 'Sumbisori — phim về bulteok của Bảo tàng Hải nữ',
  },
};

// 기본 코스 (코스 탭)
window.COURSES = [
  {
    id: 'full',
    title: '숨비소리길 전체 코스',
    desc: '공식 순서 그대로, 박물관에서 출발해 박물관으로 돌아오는 약 5.6km',
    stops: ['museum', 'samsindang', 'paengnamu', 'batdam', 'byeolbangjin', 'mudumanggae', 'bosikoji', 'mojindari', 'seongchang', 'hwanhae', 'talui', 'halmangdang', 'doguritong'],
  },
  {
    id: 'short',
    title: '해안 불턱 1시간 코스',
    desc: '별방진을 빼고 해녀들의 바닷가 일터만 걷는 짧은 길',
    stops: ['museum', 'talui', 'hwanhae', 'seongchang', 'mojindari', 'bosikoji', 'halmangdang', 'doguritong'],
  },
  {
    id: 'farm',
    title: '밭담과 별방진 코스',
    desc: '마을 신당과 팽나무, 돌담 밭길을 지나 별방진까지',
    stops: ['museum', 'samsindang', 'paengnamu', 'batdam', 'byeolbangjin', 'mudumanggae'],
  },
];

// ── 상황별 맞춤 추천 코스 (지도 위 칩으로 고름) ──
// · curated: true 인 코스만 지도 위 칩에 나옴. 코스 탭·따라걷기에서도 그대로 쓸 수 있음
// · minutes: 총 소요 시간(분) — 걷는 시간 + 머무는 시간을 사람이 정한 값
// · cur: 칩 이름 · 핵심 포인트 3줄 · 해설사 안내 멘트 (ko·en·zh·ja·vi — 멘트는 음성으로도 읽음)
window.COURSES.push(
  {
    id: 'kids', curated: true, emoji: '👶', color: '#2f9e6a', pose: 'welcome', minutes: 90,
    title: '아이와 함께하는 해녀 마을 코스',
    desc: '박물관 관람 뒤 평탄한 해안길만 짧게, 썰물 때 추천',
    stops: ['museum', 'halmangdang', 'doguritong', 'talui', 'mojindari'],
    cur: {
      ko: { chip: '아이와 함께', points: ['해녀박물관 전시와 3층 전망대', '평탄한 해안길만 짧게', '썰물 때 도구리통 물통 구경'], say: '박물관에서 해녀 이야기를 먼저 보고, 평평한 바닷길만 살살 걸어요. 썰물 때 오면 물통이 잘 보여요!' },
      en: { chip: 'With kids', points: ['Museum exhibits and 3rd-floor lookout', 'A short, flat coastal path', 'See the spring pools at low tide'], say: 'Let’s start with the haenyeo stories in the museum, then stroll the flat seaside path. Come at low tide to see the spring pools!' },
      zh: { chip: '亲子路线', points: ['海女博物馆展览与3楼观景台', '只走平坦的短海岸路', '退潮时看涌泉水池'], say: '先在博物馆看看海女的故事，再沿着平坦的海边小路慢慢走。退潮时来，能看清泉水池哦！' },
      ja: { chip: '子どもと一緒に', points: ['海女博物館の展示と3階展望台', '平らな海沿いの道だけ短く', '干潮時に湧き水の水場を見る'], say: 'まず博物館で海女の話を見て、平らな海沿いの道をのんびり歩きましょう。干潮のときに来ると水場がよく見えますよ！' },
      vi: { chip: 'Cùng trẻ nhỏ', points: ['Triển lãm bảo tàng và đài ngắm tầng 3', 'Chỉ đi đoạn đường biển ngắn, bằng phẳng', 'Ngắm bể nước suối khi triều xuống'], say: 'Mình xem chuyện hải nữ ở bảo tàng trước, rồi thong thả đi đường biển bằng phẳng nhé. Đến lúc triều xuống sẽ thấy rõ bể nước suối!' },
    },
  },
  {
    id: 'haenyeo', curated: true, emoji: '🤿', color: '#1f7fb3', pose: 'point', minutes: 75,
    title: '해녀의 하루 따라 걷기',
    desc: '탈의장·불턱·갯담·해신당, 해녀들의 일터와 쉼터만 골라서',
    stops: ['museum', 'talui', 'mojindari', 'bosikoji', 'mudumanggae', 'halmangdang'],
    cur: {
      ko: { chip: '해녀의 하루', points: ['옷 갈아입고 불 쬐던 불턱 두 곳', '돌로 만든 그물 무두망개', '바다의 안녕을 빌던 갯것할망당'], say: '해녀 삼춘들이 바다에 들고 나던 길을 그대로 따라가요. 불턱에선 숨비소리를 상상해 보세요!' },
      en: { chip: 'A haenyeo’s day', points: ['Two bulteok where divers changed and warmed up', 'Mudumanggae, a fish trap made of stone', 'Gaetgeot Halmangdang, the sea shrine'], say: 'We’ll follow the very path the haenyeo took to and from the sea. At the bulteok, imagine the sumbisori whistle!' },
      zh: { chip: '海女的一天', points: ['两处海女换衣取暖的“不特”', '用石头砌成的渔网“无头望开”', '祈求海上平安的海神堂'], say: '我们沿着海女们出海归来的路走。到了不特，想象一下“嘘比声”吧！' },
      ja: { chip: '海女の一日', points: ['着替えて火にあたったプルトク2か所', '石で作った網・ムドゥマンゲ', '海の安全を祈った海神堂'], say: '海女さんたちが海へ行き来した道をそのままたどります。プルトクではスムビソリを想像してみてね！' },
      vi: { chip: 'Một ngày hải nữ', points: ['Hai bulteok nơi hải nữ thay đồ, sưởi lửa', 'Mudumanggae — lưới đánh cá bằng đá', 'Miếu thần biển cầu bình an'], say: 'Mình đi đúng con đường các hải nữ ra biển và trở về. Đến bulteok, hãy tưởng tượng tiếng huýt sumbisori nhé!' },
    },
  },
  {
    id: 'history-deep', curated: true, emoji: '📜', color: '#6b4fd8', pose: 'explain', minutes: 120,
    title: '바다를 지킨 역사 코스',
    desc: '해녀항일운동기념탑에서 별방진·환해장성까지, 이 바다의 싸움과 방어',
    stops: ['museum', 'batdam', 'byeolbangjin', 'hwanhae', 'seongchang'],
    cur: {
      ko: { chip: '바다를 지킨 역사', points: ['1932년 해녀항일운동기념탑', '1510년 왜구를 막은 별방진', '섬을 두른 해안 성담 환해장성'], say: '해녀들이 일제에 맞선 이야기부터, 왜구를 막던 성까지 시간 여행을 떠나 볼까요?' },
      en: { chip: 'Guardians of the sea', points: ['1932 Haenyeo Anti-Japanese Movement memorial', 'Byeolbangjin, built in 1510 against pirates', 'Hwanhae Jangseong, the island’s coastal wall'], say: 'From the haenyeo who stood up to colonial rule to the forts built against pirates — ready to travel back in time?' },
      zh: { chip: '守护大海的历史', points: ['1932年海女抗日运动纪念塔', '1510年为抵御倭寇修筑的别防镇', '环绕全岛的海岸城墙环海长城'], say: '从海女们反抗日本殖民统治的故事，到抵御倭寇的城池，一起来一趟时光之旅吧？' },
      ja: { chip: '海を守った歴史', points: ['1932年 海女抗日運動記念塔', '1510年 倭寇を防いだ別防鎮', '島を囲んだ海岸の石垣・環海長城'], say: '日本の植民地支配に立ち向かった海女の話から、倭寇を防いだ城まで、時間旅行に出かけましょうか？' },
      vi: { chip: 'Lịch sử giữ biển', points: ['Tháp tưởng niệm phong trào kháng Nhật của hải nữ 1932', 'Byeolbangjin, xây năm 1510 chống cướp biển', 'Hwanhae Jangseong, tường thành ven biển quanh đảo'], say: 'Từ chuyện các hải nữ chống ách đô hộ đến những thành lũy ngăn cướp biển — cùng du hành ngược thời gian nhé?' },
    },
  },
);

// ── 코스 대표 사진 (명소 id → 그 명소의 사진을 홈 '추천 코스' 카드에 크게 씀) ──
// 명소 사진(image)을 넣으면 카드에 나옴. 사진이 없으면 이모지 카드로 보임
const COURSE_COVER = { full: 'museum', short: 'mojindari', farm: 'byeolbangjin', kids: 'doguritong', haenyeo: 'bosikoji', 'history-deep': 'byeolbangjin' };
window.COURSES.forEach((c) => { c.cover = c.cover || COURSE_COVER[c.id]; });

// ── 편의시설 (지도 레이어) ──
// ⚠️ 예시 데이터입니다. 실제 화장실·주차장 위치와 무장애 길은 현장·해녀박물관 자료로 확인한 뒤 바꾸세요.
// · parking.busy: 혼잡도 예측을 조금 더/덜 붐비게 (-1 ~ +1). 실시간 정보를 연결하려면 app.js 의 parkingLevel 만 바꾸면 됨
window.FACILITIES = {
  toilets: [
    { id: 'wc-museum', lat: 33.5241, lng: 126.8633, access: true, ko: '해녀박물관 화장실', en: 'Haenyeo Museum restroom', zh: '海女博物馆洗手间', ja: '海女博物館のトイレ', vi: 'Nhà vệ sinh Bảo tàng Hải nữ' },
    { id: 'wc-byeolbang', lat: 33.5228, lng: 126.8932, access: false, ko: '별방진 앞 공중화장실', en: 'Restroom by Byeolbangjin', zh: '别防镇前公共厕所', ja: '別防鎮前の公衆トイレ', vi: 'Nhà vệ sinh trước Byeolbangjin' },
  ],
  parking: [
    { id: 'p-museum', lat: 33.5236, lng: 126.8622, busy: 0.3, ko: '해녀박물관 주차장', en: 'Haenyeo Museum parking', zh: '海女博物馆停车场', ja: '海女博物館駐車場', vi: 'Bãi đỗ xe Bảo tàng Hải nữ' },
    { id: 'p-byeolbang', lat: 33.5226, lng: 126.8948, busy: -0.4, ko: '별방진 앞 주차 공간', en: 'Parking by Byeolbangjin', zh: '别防镇前停车处', ja: '別防鎮前の駐車スペース', vi: 'Chỗ đỗ xe trước Byeolbangjin' },
  ],
  // 무장애 길: 턱·계단이 적은 길 (예시)
  paths: [
    { id: 'bf-coast', ko: '박물관 ~ 도구리통 해안길', en: 'Museum – Doguritong coastal path', zh: '博物馆～道古里桶海岸路', ja: '博物館〜トグリトンの海岸道', vi: 'Đường biển Bảo tàng – Doguritong',
      pts: [[33.52428, 126.86291], [33.5250, 126.8615], [33.5258, 126.8618], [33.5262, 126.8605]] },
    { id: 'bf-seodong', ko: '해녀탈의장 ~ 모진다리 불턱 해안길', en: 'Changing house – Mojindari coastal path', zh: '海女更衣室～毛珍桥不特海岸路', ja: '海女脱衣場〜モジンダリ・プルトクの海岸道', vi: 'Đường biển nhà thay đồ – Mojindari',
      pts: [[33.5268, 126.869], [33.527, 126.872], [33.5272, 126.875], [33.5268, 126.88]] },
  ],
};

// ── 체험 & 로컬 맛집·카페 ──
// ⚠️ 예시 데이터입니다 (가게 이름·메뉴·시간 모두). 실제 운영 중인 곳의 정보로 바꾸세요.
// · slots: 오늘 체험 시작 시각 · booking: reserve 예약 필수 | walkin 현장 접수 | both 둘 다 · closed: 쉬는 요일 (0=일 … 6=토)
// · hours: [여는 시각, 닫는 시각]
window.LOCAL = {
  experiences: [
    { id: 'exp-tewak', emoji: '🟠', lat: 33.5246, lng: 126.8640, duration: 40, slots: ['10:30', '14:00'], booking: 'both', closed: [1],
      ko: { name: '미니 테왁 만들기', desc: '해녀의 부표 테왁을 작은 열쇠고리로 만들어요' },
      en: { name: 'Mini tewak craft', desc: 'Make a key ring shaped like a haenyeo’s tewak float' },
      zh: { name: '迷你浮球“特瓦克”制作', desc: '把海女的浮球做成小钥匙扣' },
      ja: { name: 'ミニ・テワク作り', desc: '海女の浮き「テワク」を小さなキーホルダーに' },
      vi: { name: 'Làm phao tewak mini', desc: 'Làm móc khóa hình phao tewak của hải nữ' } },
    { id: 'exp-song', emoji: '🎶', lat: 33.5240, lng: 126.8628, duration: 30, slots: ['11:00', '15:00'], booking: 'walkin', closed: [1],
      ko: { name: '해녀 노래 배우기', desc: '노 저으며 부르던 해녀 노래 한 소절 따라 부르기' },
      en: { name: 'Learn a haenyeo song', desc: 'Sing along to a verse of the divers’ rowing song' },
      zh: { name: '学唱海女之歌', desc: '跟着唱一段海女划船时的歌' },
      ja: { name: '海女の歌を習う', desc: '舟をこぎながら歌った海女の歌をひと節' },
      vi: { name: 'Học hát bài ca hải nữ', desc: 'Hát theo một đoạn bài ca chèo thuyền của hải nữ' } },
  ],
  food: [
    { id: 'food-jeonbok', type: 'food', emoji: '🐚', lat: 33.5255, lng: 126.8600, hours: ['09:00', '19:00'], closed: [],
      ko: { name: '해녀의 집 전복죽', menu: '전복죽 · 성게미역국' }, en: { name: 'Haenyeo house abalone porridge', menu: 'Abalone porridge · sea-urchin seaweed soup' },
      zh: { name: '海女之家鲍鱼粥', menu: '鲍鱼粥 · 海胆海带汤' }, ja: { name: '海女の家のアワビ粥', menu: 'アワビ粥 · ウニわかめスープ' }, vi: { name: 'Cháo bào ngư nhà hải nữ', menu: 'Cháo bào ngư · canh rong biển nhím biển' } },
    { id: 'food-gogi', type: 'food', emoji: '🐟', lat: 33.5262, lng: 126.8675, hours: ['11:00', '20:00'], closed: [2],
      ko: { name: '바당 고등어구이', menu: '고등어구이 정식 · 갈치조림' }, en: { name: 'Seaside grilled mackerel', menu: 'Grilled mackerel set · braised hairtail' },
      zh: { name: '海边烤青花鱼', menu: '烤青花鱼套餐 · 炖带鱼' }, ja: { name: '海辺のサバ焼き', menu: 'サバ焼き定食 · タチウオの煮付け' }, vi: { name: 'Cá thu nướng bên biển', menu: 'Suất cá thu nướng · cá hố kho' } },
    { id: 'cafe-sea', type: 'cafe', emoji: '☕', lat: 33.5266, lng: 126.8655, hours: ['10:00', '19:00'], closed: [],
      ko: { name: '세화 바다 카페', menu: '당근 주스 · 우뭇가사리 푸딩' }, en: { name: 'Sehwa seaside café', menu: 'Carrot juice · agar pudding' },
      zh: { name: '细花海边咖啡馆', menu: '胡萝卜汁 · 石花菜布丁' }, ja: { name: 'セファ海辺カフェ', menu: 'にんじんジュース · テングサのプリン' }, vi: { name: 'Cà phê biển Sehwa', menu: 'Nước ép cà rốt · pudding thạch rau câu' } },
  ],
};

// ── 히든 스팟 (숨은 포토존) — 사람 많은 곳을 피해 한적한 곳으로 발길을 나누는 미션 ──
// · 지도에는 '?' 자물쇠로 숨겨져 있다가, radius(m) 안에 들어가거나 지도 레이어 창의 [히든 스팟 발견 테스트]로 열림
// ⚠️ 예시 장소이며 좌표는 대략입니다. 현장에서 실제로 한적하고 사진 찍기 좋은 곳을 골라 바꾸세요.
window.HIDDEN_SPOTS = [
  {
    id: 'hidden-batdam', emoji: '🪨', lat: 33.5233, lng: 126.8865, radius: 25, points: 200,
    ko: { name: '밭담 사이 바람 쉼터', hint: '밭담길 중간, 돌담이 겹겹이 꺾이는 곳', story: '돌담이 꺾이며 바람을 막아 주는 조용한 밭 모퉁이예요. 검은 돌담과 초록 밭을 함께 담아 보세요.' },
    en: { name: 'Wind Nook in the Stone Fields', hint: 'Midway along the Batdam path, where the walls zig-zag', story: 'A quiet field corner where the bending walls block the wind. Frame black stone against green fields.' },
    zh: { name: '石墙田间避风角', hint: '田埂石墙路中段，石墙层层转弯的地方', story: '石墙转弯挡住了风，是个安静的田间角落。把黑色石墙和绿色田地一起拍进来吧。' },
    ja: { name: '石垣畑の風よけコーナー', hint: 'パッダム道の途中、石垣が幾重にも折れる場所', story: '石垣が折れて風をさえぎる静かな畑の角。黒い石垣と緑の畑を一緒に撮ってみて。' },
    vi: { name: 'Góc tránh gió giữa ruộng tường đá', hint: 'Giữa đường Batdam, nơi tường đá gấp khúc', story: 'Góc ruộng yên tĩnh nơi tường đá gấp khúc chắn gió. Hãy chụp tường đá đen cùng ruộng xanh.' },
  },
  {
    id: 'hidden-wondam', emoji: '🌅', lat: 33.5263, lng: 126.8855, radius: 25, points: 200,
    ko: { name: '썰물 원담 전망 바위', hint: '무두망개 서쪽 바위, 썰물 때 돌그물이 다 보이는 자리', story: '썰물이 되면 둥근 돌그물이 바다 위로 드러나요. 해 질 무렵엔 물웅덩이에 노을이 비쳐요.' },
    en: { name: 'Low-tide Fish-trap Lookout', hint: 'Rocks west of Mudumanggae, where the whole trap shows at low tide', story: 'At low tide the round stone trap rises from the sea. At sunset the pools reflect the sky.' },
    zh: { name: '退潮石网观景岩', hint: '无头望开西边的岩石，退潮时能看到整个石网', story: '退潮时，圆圆的石网会露出海面。傍晚时分，水洼里映着晚霞。' },
    ja: { name: '干潮のウォンダム展望岩', hint: 'ムドゥマンゲの西の岩、干潮で石の網が全部見える場所', story: '干潮になると丸い石の網が海から現れます。夕暮れには水たまりに夕焼けが映ります。' },
    vi: { name: 'Mỏm đá ngắm lưới đá khi triều xuống', hint: 'Mỏm đá phía tây Mudumanggae, nơi thấy trọn lưới đá khi triều rút', story: 'Khi triều xuống, lưới đá tròn nhô lên khỏi mặt biển. Lúc hoàng hôn, vũng nước phản chiếu ráng chiều.' },
  },
];

// ── 해녀 삼춘의 이야기 (오디오북) ──
// ⚠️ 실존 인물의 인터뷰가 아니라, 해녀 문화 자료를 바탕으로 재구성한 '가상의 이야기'입니다 (화면에도 표시).
//    실제 해녀 삼춘 인터뷰를 녹음하게 되면 이 글과 목소리를 바꾸세요.
window.SAMCHUN = [
  {
    id: 'sanggun', emoji: '🤿', tagKind: 'heritage',
    ko: { name: '상군 해녀 삼춘', tag: '유네스코 인류무형문화유산 · 제주해녀문화', quote: '바당은 욕심 내민 안 되여. 숨 한 번만큼만 가져오는 거주.',
      story: '해녀는 실력에 따라 상군, 중군, 하군으로 나뉘어요. 상군은 깊은 바다까지 들어가 숨을 오래 참는 사람이지요. 그래도 아무리 잘하는 해녀도 숨이 다하면 올라와야 해요. 욕심을 부려 숨을 넘기면 바다에서 못 나오니까요. 그래서 우리는 숨 한 번만큼만 바다에서 얻는다고 말해요.' },
    en: { name: 'The Master Diver', tag: 'UNESCO Intangible Heritage · Jeju Haenyeo culture', quote: 'Never be greedy at sea. Take only what one breath allows.',
      story: 'Haenyeo are ranked sanggun, junggun and hagun by skill. A sanggun dives deepest and holds her breath longest. Yet even the best diver must surface when her breath runs out — push past it and the sea won’t let you go. So we say: take from the sea only as much as one breath allows.' },
    zh: { name: '上军海女长辈', tag: '联合国教科文组织人类非物质文化遗产 · 济州海女文化', quote: '在海里不能贪心，只取一口气能取的。',
      story: '海女按本事分为上军、中军、下军。上军能潜到最深、憋气最久。可再厉害的海女，气用完了也得上来。贪心多待，就出不了海了。所以我们说，在海里只取一口气能取到的东西。' },
    ja: { name: '上軍の海女のおばあさん', tag: 'ユネスコ無形文化遺産 · 済州海女文化', quote: '海で欲張っちゃいけないよ。ひと息の分だけもらうのさ。',
      story: '海女は腕前によって上軍・中軍・下軍に分かれます。上軍はいちばん深く潜り、いちばん長く息をこらえる人。でもどんなに上手な海女でも、息が尽きたら上がらなきゃいけません。欲張って息を越えたら、海から戻れなくなるからね。だから私たちは、ひと息の分だけ海からもらうと言うんです。' },
    vi: { name: 'Bà hải nữ thượng quân', tag: 'Di sản phi vật thể UNESCO · Văn hóa hải nữ Jeju', quote: 'Ở biển không được tham. Chỉ lấy bằng một hơi thở thôi.',
      story: 'Hải nữ chia thành thượng quân, trung quân, hạ quân theo tay nghề. Thượng quân lặn sâu nhất, nín thở lâu nhất. Nhưng dù giỏi đến đâu, hết hơi là phải ngoi lên. Tham mà quá hơi thì biển không trả mình về. Nên chúng tôi nói: chỉ lấy từ biển bằng một hơi thở thôi.' },
  },
  {
    id: 'bulteok', emoji: '🔥', tagKind: 'life',
    ko: { name: '불턱에서 배운 삼춘', tag: '해녀 공동체 · 불턱', quote: '물질은 불턱에서 배왔주. 선배 말 한마디가 목숨이었어.',
      story: '어릴 때 처음 바다에 나가면 불턱에서 언니들 이야기를 들었어요. 오늘은 어느 바다밭에 전복이 많은지, 어느 여 근처는 물살이 센지. 불을 쬐며 몸을 녹이는 동안 그런 이야기가 오갔지요. 불턱은 우리 해녀들의 학교이자 마을 회의장이었어요.' },
    en: { name: 'The Diver Taught at the Bulteok', tag: 'Haenyeo community · Bulteok', quote: 'I learned to dive at the bulteok. One word from an elder could save your life.',
      story: 'When I first went to sea as a girl, I listened to the older divers at the bulteok — which sea field had abalone today, which rocks had strong currents. Those stories passed around while we warmed ourselves by the fire. The bulteok was our school and our village meeting hall.' },
    zh: { name: '在不特学艺的长辈', tag: '海女共同体 · 不特', quote: '下海的本事是在不特学的，前辈一句话就是一条命。',
      story: '小时候第一次下海，就在不特听姐姐们讲话：今天哪片海田鲍鱼多，哪块礁石附近水流急。大家围着火取暖时，这些话就传开了。不特是我们海女的学校，也是村里的会议场。' },
    ja: { name: 'プルトクで学んだおばあさん', tag: '海女の共同体 · プルトク', quote: '海の仕事はプルトクで覚えた。先輩のひと言が命綱だったよ。',
      story: '小さい頃はじめて海に出たとき、プルトクで先輩たちの話を聞きました。今日はどの海の畑にアワビが多いか、どの岩のそばは潮が速いか。火にあたって体を温めながら、そんな話が行き交ったものです。プルトクは私たち海女の学校で、村の会議場でもありました。' },
    vi: { name: 'Bà học nghề ở bulteok', tag: 'Cộng đồng hải nữ · Bulteok', quote: 'Nghề lặn tôi học ở bulteok. Một lời của người đi trước là cả mạng sống.',
      story: 'Lần đầu ra biển hồi nhỏ, tôi ngồi ở bulteok nghe các chị kể: hôm nay ruộng biển nào nhiều bào ngư, mỏm đá nào nước xiết. Vừa sưởi lửa cho ấm người, chuyện vừa truyền tai nhau. Bulteok là trường học và cũng là nơi họp làng của hải nữ chúng tôi.' },
  },
  {
    id: 'sumbi', emoji: '🫧', tagKind: 'heritage',
    ko: { name: '숨비소리 내는 삼춘', tag: '해녀의 소리 · 숨비소리', quote: '호오이— 그 소리 나믄 살아서 올라온 거라.',
      story: '물속에서 숨을 참다가 물 위로 올라오면, 참았던 숨을 한꺼번에 내쉬어요. 그때 휘파람 같은 소리가 나는데 그게 숨비소리예요. 바다 위에서 그 소리가 들리면 옆의 해녀들도 아, 저 사람 무사히 올라왔구나 하고 안심하지요. 테왁은 우리가 어디 있는지 알려 주는 표시였고요.' },
    en: { name: 'The Sumbisori Whistle', tag: 'Voice of the haenyeo · Sumbisori', quote: 'Hoo-ee— when you hear that, she’s come up alive.',
      story: 'After holding our breath underwater, we surface and let it all out at once. It makes a whistling sound — that’s sumbisori. When the others hear it across the water they know you’re safe. And the orange tewak float showed everyone where each of us was.' },
    zh: { name: '发出“嘘比声”的长辈', tag: '海女之声 · 嘘比声', quote: '呼——听到这个声音，就是活着上来了。',
      story: '在水里憋着气，浮出水面时一口气全吐出来，会发出像口哨一样的声音，那就是“嘘比声”。海面上听到这声音，旁边的海女就放心了：她平安上来了。浮球“特瓦克”也是告诉大家我们在哪里的标记。' },
    ja: { name: 'スムビソリのおばあさん', tag: '海女の声 · スムビソリ', quote: 'ホーイ——その音がしたら、生きて上がってきたってことさ。',
      story: '水の中で息をこらえて、水面に上がったら一気に吐き出します。そのとき口笛のような音が出る、それがスムビソリです。海の上でその音が聞こえると、そばの海女たちも「無事に上がってきた」と安心するんです。テワクは、私たちがどこにいるかを知らせる目印でもありました。' },
    vi: { name: 'Bà và tiếng sumbisori', tag: 'Tiếng của hải nữ · Sumbisori', quote: 'Hoo-ii— nghe tiếng ấy là người đã ngoi lên còn sống.',
      story: 'Nín thở dưới nước, ngoi lên mặt biển là thở ra một hơi dài. Lúc ấy phát ra tiếng như huýt sáo — đó là sumbisori. Nghe tiếng ấy trên mặt nước, các hải nữ bên cạnh mới yên tâm: chị ấy lên an toàn rồi. Còn phao tewak là dấu cho mọi người biết mình đang ở đâu.' },
  },
];

// GPS 스탬프 투어
// · spots: 스탬프를 찍는 명소 id (SPOTS 의 id). 이 순서대로 스탬프북에 놓임
// · radius: 이 거리(m) 안에 들어오면 자동으로 스탬프. GPS 오차가 maxAccuracy(m)보다 크면 기다림
// · rewards: 다 모으면 주는 쿠폰. 가게 이름·혜택 글자는 js/i18n.js 의 reward.<id>.* 에 있음
//   ⚠️ 지금 가게 이름·혜택은 예시입니다. 실제 제휴 가게와 혜택을 정한 뒤 바꾸세요.
//   ⚠️ 명소 좌표가 대략이라 20m 판정이 어긋날 수 있습니다. 현장에서 좌표를 고친 뒤 운영하세요.
window.STAMP_TOUR = {
  radius: 20,
  maxAccuracy: 50,
  spots: ['museum', 'byeolbangjin', 'bosikoji', 'mojindari', 'halmangdang', 'doguritong'],
  couponDays: 30,
  rewards: [
    { id: 'cafe', emoji: '☕', color: '#1f7fb3' },
    { id: 'omegi', emoji: '🐚', color: '#e0559b' },
    { id: 'gyul', emoji: '🍊', color: '#f08a24' },
  ],
};

// 해녀 마을 퀴즈 (명소마다 O/X 1개)
// · answer: 'O' 또는 'X' · points: 맞히면 주는 포인트 (퀴즈마다 한 번만)
// ⚠️ 해녀박물관 공식 코스 안내·언론 기사를 바탕으로 쓴 초안입니다. 운영 전에 한 번 더 확인하세요.
window.QUIZZES = [
  {
    id: 'q-museum', spot: 'museum', answer: 'O', points: 100,
    ko: { hook: '해녀들이 일어선 날', q: '1932년 해녀항일운동은 세화 장날에 하도리 해녀들의 시위로 시작되었다.',
      story: '정답이에요! 1932년 1월 7일 세화 장날, 하도리 해녀 300여 명이 일제의 수탈에 맞서 첫 시위를 벌였어요. 해녀어업조합이 해녀들의 몫을 빼앗는 기관이 되어 버렸기 때문이에요. 박물관 입구의 기념탑이 바로 그 해녀들을 기려요.' },
    en: { hook: 'The day the divers rose up', q: 'The 1932 Haenyeo Anti-Japanese Movement began with a protest by Hado divers on Sehwa market day.',
      story: 'Correct! On 7 January 1932, Sehwa market day, about 300 Hado-ri divers held the first protest against colonial exploitation — the divers’ fishing cooperative had become a tool for taking their earnings. The memorial at the museum entrance honours them.' },
    zh: { hook: '海女们站起来的那一天', q: '1932年海女抗日运动，是从细花赶集日下道里海女的示威开始的。',
      story: '答对了！1932年1月7日细花赶集日，下道里300多名海女为反抗日本的掠夺举行了第一次示威。因为海女渔业组合变成了夺走海女收入的机构。博物馆入口的纪念塔就是为纪念她们而建的。' },
    ja: { hook: '海女たちが立ち上がった日', q: '1932年の海女抗日運動は、細花の市の日に下道里の海女たちのデモから始まった。',
      story: '正解！1932年1月7日、細花の市の日に、下道里の海女300人余りが日本の収奪に抗して最初のデモを行いました。海女漁業組合が海女の取り分を奪う機関になってしまったからです。博物館入口の記念塔は、その海女たちをたたえています。' },
    vi: { hook: 'Ngày các hải nữ đứng lên', q: 'Phong trào kháng Nhật của hải nữ năm 1932 bắt đầu bằng cuộc biểu tình của hải nữ Hado vào ngày chợ Sehwa.',
      story: 'Chính xác! Ngày 7/1/1932, phiên chợ Sehwa, khoảng 300 hải nữ làng Hado đã biểu tình lần đầu chống sự bóc lột của Nhật, vì hợp tác xã hải nữ đã thành công cụ tước đoạt thu nhập của họ. Tháp tưởng niệm ở lối vào bảo tàng tôn vinh các bà.' },
  },
  {
    id: 'q-byeolbang', spot: 'byeolbangjin', answer: 'O', points: 100,
    ko: { hook: '하도리의 옛 이름', q: '별방진은 조선 중종 때 왜구를 막으려고 쌓은 성이다.',
      story: '맞아요! 1510년(중종 5년) 제주목사 장림이 우도 근처에 자주 나타나던 왜구를 막으려고 김녕에 있던 방호소를 이곳으로 옮겨 쌓았어요. 별방은 하도리의 옛 이름이랍니다.' },
    en: { hook: 'Hado’s old name', q: 'Byeolbangjin was built in the reign of King Jungjong of Joseon to keep out Japanese pirates.',
      story: 'True! In 1510, Jeju governor Jang Rim moved the Gimnyeong garrison here to stop pirates who kept appearing near Udo. “Byeolbang” is the old name of Hado-ri.' },
    zh: { hook: '下道里的旧名', q: '别防镇是朝鲜中宗时期为抵御倭寇而修筑的城。',
      story: '答对了！1510年（中宗五年），济州牧使张林为抵御常在牛岛附近出没的倭寇，把金宁的防护所迁到这里修筑。“别防”就是下道里的旧名。' },
    ja: { hook: '下道里の昔の名前', q: '別防鎮は朝鮮の中宗の時代、倭寇を防ぐために築かれた城である。',
      story: 'その通り！1510年（中宗5年）、済州牧使の張林が牛島近くにたびたび現れる倭寇を防ぐため、金寧の防護所をここへ移して築きました。「別防」は下道里の昔の名前です。' },
    vi: { hook: 'Tên xưa của Hado', q: 'Byeolbangjin được xây dưới thời vua Jungjong triều Joseon để ngăn cướp biển Nhật.',
      story: 'Đúng rồi! Năm 1510, mục sứ Jeju Jang Rim dời đồn phòng thủ Gimnyeong về đây để chặn cướp biển hay xuất hiện gần đảo Udo. "Byeolbang" là tên xưa của làng Hado.' },
  },
  {
    id: 'q-bulteok', spot: 'mojindari', answer: 'X', points: 100,
    ko: { hook: '돌담 안의 비밀 공간', q: '불턱은 해녀가 잡은 해산물을 사고팔던 바닷가 시장이다.',
      story: '아쉽지만 틀렸어요! 불턱은 해녀들이 옷을 갈아입고 불을 쬐어 몸을 녹이던 바닷가 돌담 공간이에요. 물질 기술과 바다 정보를 나누고 함께 일을 정하던, 해녀 공동체의 중심이었답니다.' },
    en: { hook: 'The secret space inside the walls', q: 'A bulteok is a seaside market where divers sold their catch.',
      story: 'Not quite! A bulteok is a stone-walled spot by the sea where divers changed and warmed up by a fire. It was the heart of the diving community — where skills and sea knowledge were shared and decisions made together.' },
    zh: { hook: '石墙里的秘密空间', q: '“不特”是海女买卖海产品的海边市场。',
      story: '可惜答错了！“不特”是海女们换衣服、烤火取暖的海边石墙空间。她们在这里分享潜水技术和海洋信息，一起商量事情，是海女共同体的中心。' },
    ja: { hook: '石垣の中の秘密の場所', q: 'プルトクは海女が獲った海産物を売り買いした海辺の市場である。',
      story: '残念、違います！プルトクは海女が着替えて火にあたり、体を温めた海辺の石垣の場所です。海の技や情報を分かち合い、物事を一緒に決めた、海女の共同体の中心でした。' },
    vi: { hook: 'Không gian bí mật trong tường đá', q: 'Bulteok là chợ ven biển nơi hải nữ mua bán hải sản.',
      story: 'Tiếc quá, sai rồi! Bulteok là khoảng tường đá ven biển nơi hải nữ thay đồ, sưởi lửa cho ấm. Đó là trung tâm cộng đồng hải nữ — nơi truyền nghề, chia sẻ tin biển và cùng nhau quyết định.' },
  },
  {
    id: 'q-halmang', spot: 'halmangdang', answer: 'O', points: 100,
    ko: { hook: '7이 들어간 날의 제사', q: '갯것할망당에서는 매달 7일, 17일, 27일에 제를 지낸다.',
      story: '정답! 갯것할망당은 일뤳당 계열의 해신당이라 7일 간격으로 제일이 돌아와요. 해녀들은 바다의 신을 맞는 요왕맞이 때에도 이곳을 찾는답니다.' },
    en: { hook: 'Rites on the 7s', q: 'At Gaetgeot Halmangdang, rites are held on the 7th, 17th and 27th of each month.',
      story: 'Correct! It belongs to the “illwetdang” type of shrine, so rite days come every seven days. Divers also visit during the Yowang-maji rite to welcome the sea god.' },
    zh: { hook: '逢七的祭祀', q: '海货奶奶堂每月7日、17日、27日举行祭祀。',
      story: '答对了！它属于“七日堂”系的海神堂，祭日每隔七天一次。海女们在迎接龙王的“龙王迎”仪式时也会来这里。' },
    ja: { hook: '7のつく日の祭祀', q: 'ケッコッ・ハルマンダンでは毎月7日・17日・27日に祭祀を行う。',
      story: '正解！イルウェッ堂系の海神堂なので、7日ごとに祭日がめぐってきます。海女たちは海の神を迎えるヨワンマジのときにもここを訪れます。' },
    vi: { hook: 'Lễ vào những ngày có số 7', q: 'Ở miếu Gaetgeot Halmangdang, lễ cúng diễn ra vào ngày 7, 17 và 27 hằng tháng.',
      story: 'Chính xác! Đây là miếu thần biển kiểu "illwetdang" nên cứ 7 ngày lại có ngày lễ. Hải nữ cũng đến đây trong lễ Yowang-maji đón thần biển.' },
  },
  {
    id: 'q-dogu', spot: 'doguritong', answer: 'X', points: 100,
    ko: { hook: '쌍둥이 물통의 규칙', q: '도구리통의 두 물통 가운데 바다 쪽이 여자물통이다.',
      story: '아쉽게도 틀렸어요! 길가 쪽이 여자물통, 바다 쪽이 남자물통이에요. 모래바닥에서 솟는 용천수를 가둔 물통이라 밀물 때는 바닷물에 잠겨요. 썰물 때 와서 확인해 보세요!' },
    en: { hook: 'Rules of the twin pools', q: 'Of Doguritong’s two pools, the one on the sea side is the women’s pool.',
      story: 'Not quite! The roadside pool was for women and the sea-side pool for men. The pools hold spring water rising through the sand and go under at high tide — come at low tide to see!' },
    zh: { hook: '双胞胎水池的规矩', q: '道古里桶的两个水池中，靠海的是女人用的水池。',
      story: '可惜答错了！靠路边的是女人用的水池，靠海的是男人用的。水池蓄的是从沙底涌出的泉水，涨潮时会被海水淹没。退潮时来看看吧！' },
    ja: { hook: '双子の水場のきまり', q: 'トグリトンの2つの水場のうち、海側が女性用の水場である。',
      story: '残念、違います！道側が女性用、海側が男性用です。砂の底から湧く水をためた水場なので、満潮のときは海に沈みます。干潮のときに来て確かめてみて！' },
    vi: { hook: 'Quy tắc của đôi bể nước', q: 'Trong hai bể nước Doguritong, bể phía biển là bể của phụ nữ.',
      story: 'Tiếc quá, sai rồi! Bể phía đường là của phụ nữ, bể phía biển là của đàn ông. Bể chứa nước suối trào lên từ đáy cát nên bị ngập khi triều lên — hãy đến lúc triều xuống để xem nhé!' },
  },
];

// 캐릭터 꾸미기 아이템 (포인트로 해금)
// · slot: hat 모자 · bird 머리 위 새 · prop 소품   · price: 해금 포인트 (0 = 기본 제공)
// · 그림은 app.js 의 CLOSET_SVG, 이름은 js/i18n.js 의 item.<id>
// 숨비소리길에서는 해녀 물안경과 물구덕(바구니)을 더 싸게 — 해녀 마을 아이템을 먼저 모으도록
window.CLOSET_ITEMS = [
  { id: 'leaf', slot: 'hat', price: 0 },
  { id: 'goggles', slot: 'hat', price: 100 },
  { id: 'canola', slot: 'hat', price: 150 },
  { id: 'camellia', slot: 'hat', price: 200 },
  { id: 'sparrow', slot: 'bird', price: 0 },
  { id: 'bulbul', slot: 'bird', price: 120 },
  { id: 'whiteeye', slot: 'bird', price: 180 },
  { id: 'nobird', slot: 'bird', price: 0 },
  { id: 'noprop', slot: 'prop', price: 0 },
  { id: 'mulgudeok', slot: 'prop', price: 150 },
  { id: 'gyul', slot: 'prop', price: 200 },
];
// 포인트 얻는 곳: 퀴즈 정답(퀴즈마다 points) · 스탬프 하나당 아래 값 (한 번만)
window.POINTS = { perStamp: 50 };

// 이용 안내 (체험·맛집 탭 > 편의시설 아래) — 해녀박물관 공식 사이트 기준, 바뀔 수 있으니 방문 전 확인
window.INFO = [
  { title: '코스', body: '해녀박물관에서 출발해 다시 돌아오는 순환 코스, 약 5.6km (공식 안내 기준). 전체를 걸으면 2~3시간쯤 걸립니다.' },
  { title: '해녀박물관', body: '관람 09:00~18:00 (매표 17:00까지). 매주 월요일·1월 1일·설날·추석 휴관. 어른 1,100원, 청소년 500원 (도외 개인 기준), 12세 이하·65세 이상 무료. 문의 064-782-9898.' },
  { title: '걷기 좋은 때', body: '도구리통 같은 해안 지점은 밀물 때 잠기니 썰물 무렵에 걸으세요. 5월부터는 해녀들의 우뭇가사리 채취를 볼 수도 있습니다.' },
  { title: '해녀 예절', body: '불턱과 탈의장은 지금도 해녀들의 일터입니다. 물질을 방해하지 말고, 해녀분을 찍을 때는 꼭 먼저 허락을 구하세요. 해산물 채취는 마을 어촌계 허가 없이 할 수 없습니다.' },
];
