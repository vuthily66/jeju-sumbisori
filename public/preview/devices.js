// 콘솔 프리뷰 기기 목록
// w/h: CSS 픽셀 화면 크기, radius: 화면 모서리, bezel: 테두리 두께
// safeTop/safeBottom: 앱이 비워 둘 상태바·하단 제스처 영역 높이
// cutout: island(다이내믹 아일랜드) | notch(노치) | punch(펀치홀)
// buttons: [side('left'|'right'), top, height]
window.DEVICES = [
  {
    id: 'iphone15pro',
    name: 'iPhone 15 Pro',
    w: 393, h: 852, radius: 55, bezel: 12,
    safeTop: 54, safeBottom: 34,
    os: 'ios', cutout: 'island',
    frame: '#2b2b2e', edge: '#5d5d62',
    buttons: [['left', 168, 32], ['left', 228, 60], ['left', 300, 60], ['right', 260, 96]],
  },
  {
    id: 'iphone13mini',
    name: 'iPhone 13 mini',
    w: 375, h: 812, radius: 44, bezel: 12,
    safeTop: 50, safeBottom: 34,
    os: 'ios', cutout: 'notch',
    frame: '#1f2a36', edge: '#4a5866',
    buttons: [['left', 150, 30], ['left', 210, 56], ['left', 278, 56], ['right', 240, 90]],
  },
  {
    id: 'galaxys23',
    name: 'Galaxy S23',
    w: 360, h: 780, radius: 34, bezel: 9,
    safeTop: 32, safeBottom: 20,
    os: 'android', cutout: 'punch',
    frame: '#1c1c1e', edge: '#444448',
    buttons: [['right', 190, 80], ['right', 290, 44]],
  },
];
