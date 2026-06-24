/**
 * ==========================================
 * 1. Sound FX Controller (Web Audio API)
 * ==========================================
 */
class SoundFXController {
  constructor() {
    this.ctx = null;
  }

  // 브라우저 보안 정책상 사용자 클릭 상호작용 후 AudioContext 초기화가 안전함
  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playTone(freq, duration, type = 'sine', slideTo = null) {
    try {
      this.init();
      if (!this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + duration);
      }

      gainNode.gain.setValueAtTime(0.12, this.ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {
      console.warn("Audio error:", e);
    }
  }

  playClick() {
    this.playTone(550, 0.08, 'sine');
  }

  playCorrect() {
    // 경쾌하게 올라가는 도-미-솔 3화음 코드
    this.playTone(523.25, 0.08, 'sine'); // C5
    setTimeout(() => this.playTone(659.25, 0.08, 'sine'), 70); // E5
    setTimeout(() => this.playTone(783.99, 0.2, 'sine'), 140); // G5
  }

  playWrong() {
    // 웅웅거리는 하강형 비프음 (삼각파로 투박하고 귀엽게)
    this.playTone(260, 0.35, 'triangle', 120);
  }

  playFanfare() {
    // 게임 클리어 축하 멜로디 (도-미-솔-도!)
    const notes = [
      { f: 523.25, d: 0.12 }, // C5
      { f: 659.25, d: 0.12 }, // E5
      { f: 783.99, d: 0.12 }, // G5
      { f: 1046.50, d: 0.4 }  // C6
    ];
    notes.forEach((n, idx) => {
      setTimeout(() => {
        this.playTone(n.f, n.d, 'sine');
      }, idx * 130);
    });
  }
}

const SoundFX = new SoundFXController();

/**
 * ==========================================
 * 2. 캐릭터 응원 멘트 데이터베이스
 * ==========================================
 */
const SPEECH_BUBBLES_START = [
  "구구단은 세상에서 제일 재미있는 수수께끼예요!",
  "아바타 히어로님, 구구단 모험을 함께 준비해봐요!",
  "최고 점수에 도전해볼까요? 화이팅!",
  "저와 함께라면 구구단을 금방 마스터할 수 있어요!"
];

const SPEECH_BUBBLES_QUESTION = [
  "이번 문제는 식은 죽 먹기죠! 맞춰볼까요?",
  "머릿속으로 천천히 구구단을 외워보세요!",
  "정답이 반짝반짝 빛나며 보이고 있어요! 🌟",
  "조금만 집중하면 정답을 콕! 찝어낼 수 있어요.",
  "히어로님, 도와주세요! 이 문제의 정답은 뭘까요?",
  "우리 같이 만점을 향해 달려가 봐요!",
  "정답 버튼을 꾹 누르면 사운드가 띠링!"
];

const SPEECH_BUBBLES_CORRECT = [
  "대단해요! 정답이에요! 🥳",
  "와우, 천재 수학 히어로가 탄생했어요!",
  "맞았습니다! 콤보를 계속 이어가 봐요!",
  "정확한 계산이에요! 실력이 쑥쑥 늘고 있네요! 👍",
  "정말 멋져요! 막힘없이 척척 푸는군요!"
];

const SPEECH_BUBBLES_WRONG = [
  "아쉬워요! 다음 문제는 꼭 맞출 수 있어요! 😊",
  "괜찮아요! 실패는 성공의 어머니인걸요!",
  "앗, 헷갈렸나요? 다음에는 천천히 풀어봐요!",
  "다음 정답을 조준해보세요! 할 수 있습니다!",
  "집중, 집중! 포기하지 마세요! 💪"
];

/**
 * ==========================================
 * 3. 게임 상태 및 변수 선언
 * ==========================================
 */
const state = {
  currentScreen: 'start', // 'start' | 'game' | 'result'
  avatar: '🦁',
  avatarName: '멋쟁이 사자',
  mode: 'practice', // 'practice' | 'challenge' | 'speed'
  selectedDan: 2,
  
  // 게임 플레이 진행 변수들
  score: 0,
  combo: 0,
  maxCombo: 0,
  correctCount: 0,
  totalQuestions: 10,
  currentQuestionIndex: 0,
  
  // 현재 질문 상태
  currentFactorA: 0,
  currentFactorB: 0,
  correctAnswer: 0,
  
  // 스피드 레이스 모드 전용 타이머
  speedTimer: 30, // 30초
  speedTimerInterval: null,
  isAcceptingAnswers: false
};

// 로컬 스토리지 키 명칭
const HIGH_SCORES_KEY = "gugudan_highscores";

/**
 * ==========================================
 * 4. DOM 요소 매핑
 * ==========================================
 */
const DOM = {
  // 화면 섹션
  screenStart: document.getElementById('screen-start'),
  screenGame: document.getElementById('screen-game'),
  screenResult: document.getElementById('screen-result'),

  // 설정 컨트롤
  avatarGrid: document.getElementById('avatar-grid'),
  modeButtons: document.querySelectorAll('.mode-btn'),
  danSelectSection: document.getElementById('dan-select-section'),
  danGrid: document.getElementById('dan-grid'),
  btnStartGame: document.getElementById('btn-start-game'),

  // 게임 진행 중 요소
  btnBackMenu: document.getElementById('btn-back-menu'),
  scoreDisplay: document.getElementById('score-display'),
  speedTimerBox: document.getElementById('speed-timer-box'),
  timerText: document.getElementById('timer-text'),
  timerProgressContainer: document.getElementById('timer-progress-container'),
  timerProgressBar: document.getElementById('timer-progress-bar'),
  streakBox: document.getElementById('streak-box'),
  streakDisplay: document.getElementById('streak-display'),
  progressDisplay: document.getElementById('progress-display'),
  gameAvatarDisplay: document.getElementById('game-avatar-display'),
  speechText: document.getElementById('speech-text'),
  formulaCard: document.getElementById('formula-card'),
  factorA: document.getElementById('factor-a'),
  factorB: document.getElementById('factor-b'),
  questionMark: document.getElementById('question-mark'),
  optionButtons: [
    document.getElementById('btn-opt-0'),
    document.getElementById('btn-opt-1'),
    document.getElementById('btn-opt-2'),
    document.getElementById('btn-opt-3')
  ],

  // 결과 요소
  resultAvatar: document.getElementById('result-avatar'),
  resultTitle: document.getElementById('result-title'),
  resultSubtitle: document.getElementById('result-subtitle'),
  starRating: document.getElementById('star-rating'),
  finalScore: document.getElementById('final-score'),
  finalCorrect: document.getElementById('final-correct'),
  finalStreakRow: document.getElementById('final-streak-row'),
  finalStreak: document.getElementById('final-streak'),
  highScoreDisplayResult: document.getElementById('high-score-display-result'),
  btnReplay: document.getElementById('btn-replay'),
  btnToMain: document.getElementById('btn-to-main'),

  // 효과
  confettiContainer: document.getElementById('confetti-container')
};

/**
 * ==========================================
 * 5. 게임 설정 & 네비게이션 제어
 * ==========================================
 */

// 아바타 선택
DOM.avatarGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('.avatar-btn');
  if (!btn) return;
  
  SoundFX.playClick();
  
  document.querySelectorAll('.avatar-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  
  state.avatar = btn.dataset.avatar;
  state.avatarName = btn.querySelector('.avatar-name').textContent;
});

// 게임 모드 선택
document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    SoundFX.playClick();
    
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    
    state.mode = btn.dataset.mode;
    
    // 단별 연습 모드일 때만 단수 선택 화면을 표시함
    if (state.mode === 'practice') {
      DOM.danSelectSection.classList.remove('hide');
    } else {
      DOM.danSelectSection.classList.add('hide');
    }
  });
});

// 연습용 단수 선택
DOM.danGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('.dan-btn');
  if (!btn) return;
  
  SoundFX.playClick();
  
  document.querySelectorAll('.dan-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  
  state.selectedDan = parseInt(btn.dataset.dan, 10);
});

// 게임 시작 클릭
DOM.btnStartGame.addEventListener('click', () => {
  SoundFX.playClick();
  startGame();
});

// 나가기(메뉴) 클릭
DOM.btnBackMenu.addEventListener('click', () => {
  SoundFX.playClick();
  stopTimer();
  showScreen('start');
});

// 결과창에서 다시하기
DOM.btnReplay.addEventListener('click', () => {
  SoundFX.playClick();
  startGame();
});

// 결과창에서 메인으로
DOM.btnToMain.addEventListener('click', () => {
  SoundFX.playClick();
  showScreen('start');
});

/**
 * 화면 보이기/숨기기
 */
function showScreen(screenId) {
  state.currentScreen = screenId;
  DOM.screenStart.classList.remove('active');
  DOM.screenGame.classList.remove('active');
  DOM.screenResult.classList.remove('active');

  if (screenId === 'start') {
    DOM.screenStart.classList.add('active');
  } else if (screenId === 'game') {
    DOM.screenGame.classList.add('active');
  } else if (screenId === 'result') {
    DOM.screenResult.classList.add('active');
  }
}

/**
 * ==========================================
 * 6. 게임 코어 플레이 로직
 * ==========================================
 */

function startGame() {
  state.score = 0;
  state.combo = 0;
  state.maxCombo = 0;
  state.correctCount = 0;
  state.currentQuestionIndex = 0;
  state.isAcceptingAnswers = true;
  
  // UI 상태 동기화
  DOM.scoreDisplay.textContent = '0점';
  DOM.gameAvatarDisplay.textContent = state.avatar;
  DOM.streakBox.classList.add('hide');
  
  if (state.mode === 'speed') {
    state.speedTimer = 30;
    DOM.speedTimerBox.classList.remove('hide');
    DOM.timerProgressContainer.classList.remove('hide');
    DOM.progressDisplay.parentElement.classList.add('hide'); // 문제 번호 필드 숨김
    DOM.timerText.textContent = '30초';
    DOM.timerProgressBar.style.width = '100%';
    
    showScreen('game');
    setRandomSpeech(SPEECH_BUBBLES_START);
    
    // 타이머 가동
    startSpeedTimer();
    nextQuestion();
  } else {
    // 연습 모드 혹은 랜덤 도전 모드 (10문제 한정)
    state.totalQuestions = 10;
    DOM.speedTimerBox.classList.add('hide');
    DOM.timerProgressContainer.classList.add('hide');
    DOM.progressDisplay.parentElement.classList.remove('hide');
    
    showScreen('game');
    setRandomSpeech(SPEECH_BUBBLES_START);
    nextQuestion();
  }
}

/**
 * 문제 생성 및 옵션 배치
 */
function nextQuestion() {
  if (state.mode !== 'speed') {
    state.currentQuestionIndex++;
    if (state.currentQuestionIndex > state.totalQuestions) {
      endGame();
      return;
    }
    DOM.progressDisplay.textContent = `${state.currentQuestionIndex} / ${state.totalQuestions}`;
  }

  // 1. 단에 따른 인자 설정
  if (state.mode === 'practice') {
    state.currentFactorA = state.selectedDan;
    state.currentFactorB = Math.floor(Math.random() * 9) + 1; // 1 ~ 9
  } else {
    // 랜덤 도전 혹은 스피드 레이스
    state.currentFactorA = Math.floor(Math.random() * 8) + 2; // 2 ~ 9단
    state.currentFactorB = Math.floor(Math.random() * 9) + 1; // 1 ~ 9
  }
  
  state.correctAnswer = state.currentFactorA * state.currentFactorB;
  
  // 2. 텍스트 설정
  DOM.factorA.textContent = state.currentFactorA;
  DOM.factorB.textContent = state.currentFactorB;
  DOM.questionMark.textContent = '?';
  DOM.questionMark.className = 'q-mark'; // 원래 노란색으로 복귀
  DOM.formulaCard.className = 'formula-card';
  
  setRandomSpeech(SPEECH_BUBBLES_QUESTION);

  // 3. 지능적 선택지 생성 (오답 3개 + 정답 1개)
  const choices = generateChoices(state.currentFactorA, state.currentFactorB, state.correctAnswer);
  
  // 4. 사지선다 버튼 초기 렌더링
  DOM.optionButtons.forEach((btn, index) => {
    btn.textContent = choices[index];
    btn.className = 'option-btn'; // 기존 정오답 디자인 클래스 초기화
    btn.disabled = false;
  });

  state.isAcceptingAnswers = true;
}

/**
 * 정답과 밀접하여 헷갈리는 오답을 생성하는 알고리즘
 */
function generateChoices(a, b, correctVal) {
  const wrongCandidates = new Set();
  
  // 후보군 1: 정답 주변의 인접 구구단 연산 값
  wrongCandidates.add(a * (b + 1));
  wrongCandidates.add(a * (b - 1));
  wrongCandidates.add((a + 1) * b);
  wrongCandidates.add((a - 1) * b);
  
  // 후보군 2: 흔한 실수 (십의 자리와 일의 자리 뒤집기)
  if (correctVal > 10 && correctVal % 10 !== 0) {
    const tens = Math.floor(correctVal / 10);
    const units = correctVal % 10;
    const flipped = units * 10 + tens;
    if (flipped !== correctVal && flipped <= 81 && flipped >= 2) {
      wrongCandidates.add(flipped);
    }
  }

  // 후보군 3: 단순 근처 난수
  for (let offset = -4; offset <= 4; offset++) {
    if (offset !== 0) {
      const neighbor = correctVal + offset;
      if (neighbor >= 2 && neighbor <= 81) {
        wrongCandidates.add(neighbor);
      }
    }
  }

  // 정답 및 이상한 값 필터링
  wrongCandidates.delete(correctVal);
  
  const choicesArray = Array.from(wrongCandidates)
    .filter(val => val > 0)
    .sort(() => 0.5 - Math.random()) // 간단한 셔플
    .slice(0, 3); // 3개 추출

  // 만약 선택지가 모자라면 단순 난수로 보정
  while (choicesArray.length < 3) {
    const fallback = Math.floor(Math.random() * 80) + 2;
    if (fallback !== correctVal && !choicesArray.includes(fallback)) {
      choicesArray.push(fallback);
    }
  }

  // 정답 추가 및 최종 섞기
  choicesArray.push(correctVal);
  return choicesArray.sort(() => 0.5 - Math.random());
}

/**
 * 사용자가 답을 골랐을 때 호출
 */
DOM.optionButtons.forEach(btn => {
  btn.addEventListener('click', (e) => {
    if (!state.isAcceptingAnswers) return;
    
    const selectedValue = parseInt(e.target.textContent, 10);
    checkUserAnswer(selectedValue, e.target);
  });
});

function checkUserAnswer(selectedVal, clickedBtn) {
  state.isAcceptingAnswers = false;
  
  const isCorrect = (selectedVal === state.correctAnswer);
  
  // 정오답 여부 애니메이션과 피드백 표시
  if (isCorrect) {
    SoundFX.playCorrect();
    clickedBtn.classList.add('correct-pop');
    DOM.questionMark.textContent = state.correctAnswer;
    DOM.questionMark.classList.add('correct-pop');
    
    // 점수 가산 계산
    state.correctCount++;
    state.combo++;
    if (state.combo > state.maxCombo) {
      state.maxCombo = state.combo;
    }
    
    // 콤보 보너스 (콤보당 10% 추가 점수)
    const baseScore = 10;
    const comboBonus = Math.min((state.combo - 1) * 2, 10); // 최대 10점 추가 보너스
    const gained = baseScore + comboBonus;
    state.score += gained;
    
    DOM.scoreDisplay.textContent = `${state.score}점`;
    
    // 콤보 UI 갱신
    if (state.combo > 1) {
      DOM.streakBox.classList.remove('hide');
      DOM.streakDisplay.textContent = `${state.combo}🔥`;
    }
    
    setRandomSpeech(SPEECH_BUBBLES_CORRECT);
    
    // 정답일 때 미세 confetti 파티클 생성
    triggerSplashConfetti(clickedBtn);
    
  } else {
    SoundFX.playWrong();
    clickedBtn.classList.add('wrong-shake');
    DOM.formulaCard.classList.add('shake-card');
    
    // 콤보 리셋
    state.combo = 0;
    DOM.streakBox.classList.add('hide');
    
    setRandomSpeech(SPEECH_BUBBLES_WRONG);
    
    // 정답을 보여주어 피드백 제공
    DOM.questionMark.textContent = state.correctAnswer;
    DOM.questionMark.classList.add('wrong-shake');
    
    // 오답 클릭 후 다른 버튼 비활성화 및 정답 버튼 표시
    DOM.optionButtons.forEach(btn => {
      if (parseInt(btn.textContent, 10) === state.correctAnswer) {
        btn.classList.add('correct-pop');
      }
    });
  }

  // 잠시 후 다음 문제로 이행
  setTimeout(() => {
    DOM.formulaCard.classList.remove('shake-card');
    nextQuestion();
  }, 1000);
}

/**
 * ==========================================
 * 7. 스피드 레이스 모드 전용 타이머
 * ==========================================
 */
function startSpeedTimer() {
  stopTimer(); // 오작동 방지
  const startTime = Date.now();
  const totalDuration = 30 * 1000; // 30초
  
  state.speedTimerInterval = setInterval(() => {
    const elapsed = Date.now() - startTime;
    const remainingTime = Math.max(0, totalDuration - elapsed);
    const remainingSeconds = Math.ceil(remainingTime / 1000);
    
    state.speedTimer = remainingSeconds;
    DOM.timerText.textContent = `${remainingSeconds}초`;
    
    // 타이머 바 채우기 비율
    const percentage = (remainingTime / totalDuration) * 100;
    DOM.timerProgressBar.style.width = `${percentage}%`;
    
    if (remainingTime <= 0) {
      stopTimer();
      endGame();
    }
  }, 100);
}

function stopTimer() {
  if (state.speedTimerInterval) {
    clearInterval(state.speedTimerInterval);
    state.speedTimerInterval = null;
  }
}

/**
 * ==========================================
 * 8. 게임 종료 및 결과 처리
 * ==========================================
 */
function endGame() {
  stopTimer();
  SoundFX.playFanfare();
  
  // 최고기록 저장 및 로드
  const highScores = getHighScores();
  const key = `${state.mode}_${state.mode === 'practice' ? state.selectedDan : 'all'}`;
  const currentHighScore = highScores[key] || 0;
  
  let newRecord = false;
  if (state.score > currentHighScore) {
    highScores[key] = state.score;
    saveHighScores(highScores);
    newRecord = true;
  }
  
  // 결과 아바타와 점수 표시
  DOM.resultAvatar.textContent = state.avatar;
  DOM.finalScore.textContent = `${state.score}점`;
  DOM.highScoreDisplayResult.textContent = `${newRecord ? state.score : currentHighScore}점`;
  
  if (state.mode === 'speed') {
    DOM.finalCorrect.textContent = `${state.correctCount} 문제 맞춤`;
    DOM.finalStreakRow.classList.remove('hide');
    DOM.finalStreak.textContent = `${state.maxCombo} 연속🔥`;
  } else {
    DOM.finalCorrect.textContent = `${state.correctCount} / 10 문제`;
    DOM.finalStreakRow.classList.remove('hide');
    DOM.finalStreak.textContent = `${state.maxCombo} 연속🔥`;
  }

  // 성취 등급 평가 및 별 애니메이션
  let starsGained = 0;
  if (state.mode === 'speed') {
    if (state.score >= 120) starsGained = 3;
    else if (state.score >= 60) starsGained = 2;
    else if (state.score > 0) starsGained = 1;
  } else {
    const accuracy = state.correctCount / 10;
    if (accuracy === 1.0) starsGained = 3;
    else if (accuracy >= 0.7) starsGained = 2;
    else if (accuracy > 0.0) starsGained = 1;
  }

  // 별 표시 애니메이션 효과 분배
  renderStars(starsGained);
  
  // 결과 타이틀 멘트 분기
  if (starsGained === 3) {
    DOM.resultTitle.textContent = "🏆 완벽해요! 구구단 챔피언 마스터!";
    DOM.resultSubtitle.textContent = `축하해요, ${state.avatarName} 히어로님! 하나도 틀리지 않고 완벽하게 수학 모험을 완료했어요!`;
    createFullConfetti();
  } else if (starsGained === 2) {
    DOM.resultTitle.textContent = "✨ 대단해요! 거의 다 정복했어요!";
    DOM.resultSubtitle.textContent = `${state.avatarName} 히어로님! 놀라운 실력이에요. 조금만 더 연습하면 3성 마스터가 될 수 있어요!`;
    createMiniConfetti();
  } else {
    DOM.resultTitle.textContent = "👍 훌륭한 시도예요! 다음엔 더 잘할 수 있어요!";
    DOM.resultSubtitle.textContent = `도전하는 당신이 멋진 챔피언입니다! ${state.avatarName} 아바타와 함께 한 번 더 구구단 연습하러 가볼까요?`;
  }
  
  showScreen('result');
}

/**
 * 별 렌더링 애니메이션 (시간차를 두고 통통 튀어나오게)
 */
function renderStars(count) {
  const star1 = document.getElementById('star-1');
  const star2 = document.getElementById('star-2');
  const star3 = document.getElementById('star-3');

  star1.classList.remove('active');
  star2.classList.remove('active');
  star3.classList.remove('active');

  setTimeout(() => {
    if (count >= 1) star1.classList.add('active');
  }, 300);
  setTimeout(() => {
    if (count >= 2) star2.classList.add('active');
  }, 600);
  setTimeout(() => {
    if (count >= 3) star3.classList.add('active');
  }, 900);
}

/**
 * ==========================================
 * 9. 특수 효과 및 파티클 (Confetti)
 * ==========================================
 */

// 정답 버튼 클릭 시 클릭된 위치 주변으로 미세하게 풍성히 솟구치는 파티클
function triggerSplashConfetti(element) {
  const rect = element.getBoundingClientRect();
  const originX = rect.left + rect.width / 2;
  const originY = rect.top + rect.height / 2;
  const colors = ['#5cd65c', '#4eb3ff', '#ffea79', '#ff7e67', '#b18fff'];

  for (let i = 0; i < 15; i++) {
    const p = document.createElement('div');
    p.classList.add('confetti-particle');
    p.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    p.style.width = `${Math.random() * 6 + 6}px`;
    p.style.height = `${Math.random() * 6 + 6}px`;
    p.style.left = `${originX}px`;
    p.style.top = `${originY}px`;
    
    // 사방으로 퍼지는 커스텀 애니메이션 추가 정의
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * 100 + 40;
    const targetX = Math.cos(angle) * distance;
    const targetY = Math.sin(angle) * distance - 20;

    p.animate([
      { transform: 'translate(0, 0) scale(1) rotate(0deg)', opacity: 1 },
      { transform: `translate(${targetX}px, ${targetY}px) scale(0) rotate(${Math.random() * 360}deg)`, opacity: 0 }
    ], {
      duration: Math.random() * 400 + 600,
      easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)',
      fill: 'forwards'
    });

    DOM.confettiContainer.appendChild(p);
    
    // 사용한 파티클 정리
    setTimeout(() => p.remove(), 1100);
  }
}

// 3성 만점 축하용 대규모 폭죽 효과
function createFullConfetti() {
  DOM.confettiContainer.innerHTML = '';
  const colors = ['#ff7e67', '#ffea79', '#4eb3ff', '#5cd65c', '#b18fff', '#ff5232', '#00e5ff'];
  
  for (let i = 0; i < 90; i++) {
    const p = document.createElement('div');
    p.classList.add('confetti-particle');
    p.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    p.style.left = `${Math.random() * 100}vw`;
    p.style.top = `${-10 - Math.random() * 20}px`;
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    
    const size = Math.random() * 10 + 6;
    p.style.width = `${size}px`;
    p.style.height = `${size}px`;
    
    const duration = Math.random() * 1.8 + 1.4;
    const delay = Math.random() * 0.8;
    p.style.animation = `fall ${duration}s ease-out ${delay}s forwards`;
    
    DOM.confettiContainer.appendChild(p);
  }
}

// 2성 축하용 소규모 폭죽 효과
function createMiniConfetti() {
  DOM.confettiContainer.innerHTML = '';
  const colors = ['#ffea79', '#4eb3ff', '#5cd65c'];
  
  for (let i = 0; i < 35; i++) {
    const p = document.createElement('div');
    p.classList.add('confetti-particle');
    p.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    p.style.left = `${Math.random() * 80 + 10}vw`;
    p.style.top = `${-10 - Math.random() * 10}px`;
    
    const size = Math.random() * 8 + 5;
    p.style.width = `${size}px`;
    p.style.height = `${size}px`;
    
    const duration = Math.random() * 1.5 + 1.2;
    p.style.animation = `fall ${duration}s ease-out forwards`;
    
    DOM.confettiContainer.appendChild(p);
  }
}

/**
 * ==========================================
 * 10. 유틸리티 헬퍼 함수
 * ==========================================
 */

function setRandomSpeech(speechArray) {
  const index = Math.floor(Math.random() * speechArray.length);
  DOM.speechText.textContent = speechArray[index];
}

function getHighScores() {
  const stored = localStorage.getItem(HIGH_SCORES_KEY);
  return stored ? JSON.parse(stored) : {};
}

function saveHighScores(scores) {
  localStorage.setItem(HIGH_SCORES_KEY, JSON.stringify(scores));
}
