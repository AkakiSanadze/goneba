// i18n catalogs and helpers for „გონების სავარჯიშო“ (Mind Gym)

const STORAGE_KEY = 'gonis_lang';

export const catalogs = {
  ka: {
    'app.name': 'გონების სავარჯიშო',
    'tagline': 'შენი გონება — შენს მოწყობილობაზე',
    'intro.p1': 'ყოველდღიური 5-წუთიანი ვარჯიში მეხსიერების, ყურადღების, სიჩქარის, ლოგიკისა და სივრცითი აღქმისთვის. უფასოდ, რეგისტრაციის გარეშე.',
    'intro.p2': 'შენი შედეგები მხოლოდ შენს მოწყობილობაზე ინახება — არავითარი ანგარიში, არავითარი თვალყური.',

    'fit.start': 'დაიწყე კალიბრაცია',
    'fit.title': 'საწყისი კალიბრაცია',
    'fit.desc': '5 მოკლე სავარჯიშო — დავადგინოთ შენი საწყისი დონე. დაახლოებით 5 წუთი.',
    'fit.step': 'ნაბიჯი {current} / {total}',
    'fit.summary': 'კალიბრაციის შედეგები',
    'fit.summaryDesc': 'შენი საწყისი რეიტინგები დადგენილია. ახლა შეგიძლია დაიწყო ყოველდღიური ვარჯიში.',
    'fit.continue': 'მთავარზე გადასვლა',

    'home.today': 'დღევანდელი ვარჯიში',
    'home.start': 'დაიწყე ვარჯიში',
    'home.done': 'დღეს უკვე შეასრულე! შეგიძლია დამატებითი ვარჯიშიც.',
    'home.practice': 'დამატებითი ვარჯიში',
    'home.allDone': 'დღის გეგმა დასრულებულია',

    'streak.days': 'დღე',
    'streak.freeze': 'გაყინული დღე გამოყენებული',
    'streak.freezes': 'გაყინვა',
    'streak.freezesLeft': 'დარჩენილია {count} გაყინვა',
    'streak.current': '{count} დღე სერია',

    'domains.memory': 'მეხსიერება',
    'domains.attention': 'ყურადღება',
    'domains.speed': 'სიჩქარე',
    'domains.logic': 'ლოგიკა',
    'domains.spatial': 'სივრცითი აღქმა',
    'domains.flexibility': 'მოქნილობა',
    'domains.math': 'მათემატიკა',
    'domains.nback': 'სამუშაო მეხსიერება',
    'domains.divided': 'გაყოფილი ყურადღება',
    'domains.language': 'ენობრივი მოქნილობა',

    'games.names.memory': 'თავსაფრული ბადე',
    'games.names.attention': 'ფერის სიტყვა',
    'games.names.speed': 'სვლა სიჩქარეზე',
    'games.names.logic': 'რიცხვთა ნიმარი',
    'games.names.spatial': 'ბრუნვა გონებაში',
    'games.names.flexibility': 'გზაჯვარედინი',
    'games.names.math': 'არითმეტიკის დუელი',
    'games.names.nback': 'ექო ნაკადი',
    'games.names.divided': 'ლიანდაგის დისპეტჩერი',
    'games.names.language': 'ანაგრამების რბოლა',

    'games.desc.memory': 'დაიმახსოვრე და შეეხე განათებულ უჯრებს',
    'games.desc.attention': 'შეარჩიე შრიფტის ფერი და არა სიტყვის მნიშვნელობა',
    'games.desc.speed': 'შეეხე წრეებს რაც შეიძლება სწრაფად გაქრობამდე',
    'games.desc.logic': 'ამოიცანი კანონზომიერება და შეარჩიე მომდევნო რიცხვი',
    'games.desc.spatial': 'დაატრიალე ფიგურა გონებაში და იპოვე შესაბამისი ფორმა',
    'games.desc.flexibility': 'წესების სწრაფი ცვლა: დააკვირდი ფერს ან ფორმას ინდიკატორის მიხედვით',
    'games.desc.math': 'ორი ოპერაციის ელვისებური შედარება: რომელია მეტი?',
    'games.desc.nback': 'დააჭირე, როდესაც მიმდინარე სიმბოლო ემთხვევა წინა ნაბიჯს',
    'games.desc.divided': 'გადართე ისრები და მიმართე მოძრავი ვაგონები შესაბამის სადგურში',
    'games.desc.language': 'არეული ასოებიდან სწრაფად ააწყვე სწორი ქართული სიტყვა',

    'gameplay.flexRuleColor': 'წესი: შეარჩიე ფერი!',
    'gameplay.flexRuleShape': 'წესი: შეარჩიე ფორმა!',
    'gameplay.flexRuleCount': 'წესი: შეარჩიე რაოდენობა!',
    'gameplay.flexRuleUncued': 'წესი: ამოიცანი წესი!',
    'gameplay.mathPrompt': 'შეადარე ორი გამოსახულება:',
    'gameplay.leftGreater': 'მარცხენა >',
    'gameplay.equal': 'ტოლია =',
    'gameplay.rightGreater': '< მარჯვენა',
    'gameplay.nbackPrompt': 'დააკვირდი სიმბოლოების ნაკადს',
    'gameplay.nbackMatchBtn': 'ემთხვევა! (Space)',
    'gameplay.nbackPosBtn': '📍 პოზიცია [A]',
    'gameplay.nbackSymBtn': '🔣 სიმბოლო [L]',
    'gameplay.railPrompt': 'შეეხე ისრებს ლიანდაგის გადასართველად',
    'gameplay.anagramPrompt': 'ააწყვე ქართული სიტყვა:',
    'gameplay.clearWord': 'გასუფთავება',
    'gameplay.showAnswer': 'პასუხის ნახვა',
    'gameplay.correctWas': 'სწორი პასუხია: ',
    'gameplay.combo': 'კომბო',
    'gameplay.maxCombo': 'მაქს. კომბო',
    'gameplay.score': 'ქულა',
    'gameplay.arcadeScore': 'თამაშის ქულა',

    'ui.stats': 'სტატისტიკა',
    'ui.settings': 'პარამეტრები',
    'ui.games': 'ყველა თამაში',
    'ui.home': 'მთავარი',
    'ui.play': 'ითამაშე',
    'ui.again': 'კვლავ',
    'ui.homeBtn': 'მთავარზე',
    'ui.cancel': 'გაუქმება',
    'ui.exitConfirm': 'დავტოვოთ ვარჯიში? შედეგი არ შეინახება.',
    'ui.confirm': 'დიახ',
    'ui.abort': 'გამოსვლა',
    'ui.ready': 'მზადაა',
    'ui.completed': 'დასრულებული',
    'ui.round': 'რაუნდი {current} / {total}',
    'ui.trial': 'ცდა {current} / {total}',
    'ui.next': 'შემდეგი',
    'ui.close': 'დახურვა',
    'ui.levels': 'დონეები',
    'ui.back': 'უკან',

    'tiers.beginner': 'დამწყები',
    'tiers.advanced': 'მოწინავე',
    'tiers.master': 'ოსტატი',

    'levelMap.title': 'დონეების რუკა',
    'levelMap.recommended': '▶ რეკომენდებული დონე',
    'levelMap.lockedToast': 'გახსნისთვის წინა დონეზე მიიღე ⭐⭐',

    'result.score': 'ქულა',
    'result.correct': 'სიზუსტე',
    'result.rt': 'საშუალო რეაქცია',
    'result.ratingChange': 'რეიტინგის ცვლილება',
    'result.level': 'დონე',
    'result.summary': 'შედეგები',
    'result.levelUnlocked': '🔓 დონე {level} გახსნილია!',
    'result.nextLevel': 'შემდეგი დონე ▶',
    'result.levelMap': 'დონეების რუკა',
    'result.stars': 'ვარსკვლავები',

    'stats.title': 'შენი პროგრესი',
    'stats.sessions': 'სულ სესიები',
    'stats.rating': 'რეიტინგი',
    'stats.level': 'დონე',
    'stats.best': 'საუკეთესო ქულა',
    'stats.longestStreak': 'საუკეთესო სერია',
    'stats.currentStreak': 'მიმდინარე სერია',
    'stats.history': 'ბოლო 20 სესიის დინამიკა',

    'disclaimer': 'ეს არის ვარჯიშის პროგრესის მეტრიკა, არა კლინიკური შეფასება. რიცხვები ასახავს ვარჯიშობილ ამოცანებზე პროგრესს და არ ნიშნავს IQ-ს ან სამედიცინო შედეგს.',

    'settings.title': 'პარამეტრები',
    'settings.lang': 'ენა',
    'settings.sound': 'ხმა',
    'settings.soundOn': 'ჩართული',
    'settings.soundOff': 'გამორთული',
    'settings.export': 'მონაცემების გატანა (JSON)',
    'settings.import': 'მონაცემების ჩატანა',
    'settings.importSuccess': 'მონაცემები წარმატებით ჩაიტვირთა',
    'settings.importError': 'ფაილის წაკითხვა ვერ მოხერხდა',
    'settings.reset': 'ყველაფრის წაშლა',
    'settings.resetConfirm': 'დარწმუნებული ხარ? ეს შეუქცევადია.',
    'settings.privacy': 'მთელი მონაცემები ინახება მხოლოდ ამ მოწყობილობაზე. არავითარი ანგარიში, არავითარი გადაგზავნა.',

    'misc.days': 'დღე',
    'misc.ms': 'მწმ',
    'misc.dateLocale': 'ka-GE',

    'colors.red': 'წითელი',
    'colors.blue': 'ლურჯი',
    'colors.green': 'მწვანე',
    'colors.yellow': 'ყვითელი',

    'gameplay.stroopPrompt': 'შეარჩიე შრიფტის ფერი:',
    'gameplay.speedPrompt': 'შეეხე წრეს!',
    'gameplay.logicPrompt': 'რა რიცხვი უნდა იყოს შემდეგი?',
    'gameplay.spatialPrompt': 'რომელია იგივე ფიგურა? (ფიგურა შეიძლება შემობრუნდეს ნებისმიერი კუთხით, მაგრამ არ უნდა „გადაბრუნდეს“ როგორც სარკეში)',
    'spatial.refLabel': 'საცნაური ფიგურა',
    'gameplay.tapWhenReady': 'დააკვირდი ბადეს...'
  },
  en: {
    'app.name': 'Mind Gym',
    'tagline': 'Your mind, your device',
    'intro.p1': 'A daily 5-minute workout for memory, attention, speed, logic and spatial skills. Free, no sign-up.',
    'intro.p2': 'Your results stay on your device only — no account, no tracking.',

    'fit.start': 'Start calibration',
    'fit.title': 'Initial calibration',
    'fit.desc': '5 short exercises to find your starting level. About 5 minutes.',
    'fit.step': 'Step {current} of {total}',
    'fit.summary': 'Calibration Results',
    'fit.summaryDesc': 'Your baseline ratings have been established. You are ready to start daily training.',
    'fit.continue': 'Continue to Home',

    'home.today': "Today's workout",
    'home.start': 'Start workout',
    'home.done': 'Done for today! Extra practice is always available.',
    'home.practice': 'Practice more',
    'home.allDone': 'Daily plan completed',

    'streak.days': 'days',
    'streak.freeze': 'Streak freeze used',
    'streak.freezes': 'Freeze',
    'streak.freezesLeft': '{count} freeze(s) left',
    'streak.current': '{count} day streak',

    'domains.memory': 'Memory',
    'domains.attention': 'Attention',
    'domains.speed': 'Speed',
    'domains.logic': 'Logic',
    'domains.spatial': 'Spatial',
    'domains.flexibility': 'Flexibility',
    'domains.math': 'Math',
    'domains.nback': 'Working Memory',
    'domains.divided': 'Divided Attention',
    'domains.language': 'Language',

    'games.names.memory': 'Grid Recall',
    'games.names.attention': 'Color Word',
    'games.names.speed': 'Quick Tap',
    'games.names.logic': 'Number Series',
    'games.names.spatial': 'Mind Rotation',
    'games.names.flexibility': 'Mind Shift',
    'games.names.math': 'Chalkboard Duel',
    'games.names.nback': 'Echo Stream',
    'games.names.divided': 'Rail Switcher',
    'games.names.language': 'Anagram Rush',

    'games.desc.memory': 'Memorize and recall the highlighted tiles',
    'games.desc.attention': 'Pick the ink color, not the written word',
    'games.desc.speed': 'Tap targets as quickly as possible before they fade',
    'games.desc.logic': 'Identify the pattern and pick the next number',
    'games.desc.spatial': 'Mentally rotate the figure to find the matching orientation',
    'games.desc.flexibility': 'Switch focus between color and shape based on the active rule',
    'games.desc.math': 'Rapid mental math comparison: which side is greater?',
    'games.desc.nback': 'Tap when the current symbol matches the previous step',
    'games.desc.divided': 'Switch tracks to direct moving cars to matching color stations',
    'games.desc.language': 'Unscramble letters to form valid Georgian words quickly',

    'gameplay.flexRuleColor': 'Rule: Match COLOR!',
    'gameplay.flexRuleShape': 'Rule: Match SHAPE!',
    'gameplay.flexRuleCount': 'Rule: Match COUNT!',
    'gameplay.flexRuleUncued': 'Rule: Figure it out!',
    'gameplay.mathPrompt': 'Compare the two expressions:',
    'gameplay.leftGreater': 'Left >',
    'gameplay.equal': 'Equal =',
    'gameplay.rightGreater': '< Right',
    'gameplay.nbackPrompt': 'Watch the stream of symbols',
    'gameplay.nbackMatchBtn': 'Match! (Space)',
    'gameplay.nbackPosBtn': '📍 Position [A]',
    'gameplay.nbackSymBtn': '🔣 Symbol [L]',
    'gameplay.railPrompt': 'Tap switches to guide trains to stations',
    'gameplay.anagramPrompt': 'Unscramble the word:',
    'gameplay.clearWord': 'Clear',
    'gameplay.showAnswer': 'Show Answer',
    'gameplay.correctWas': 'Correct answer is: ',
    'gameplay.combo': 'Combo',
    'gameplay.maxCombo': 'Max Combo',
    'gameplay.score': 'Score',
    'gameplay.arcadeScore': 'Game Score',

    'ui.stats': 'Stats',
    'ui.settings': 'Settings',
    'ui.games': 'All games',
    'ui.home': 'Home',
    'ui.play': 'Play',
    'ui.again': 'Again',
    'ui.homeBtn': 'Home',
    'ui.cancel': 'Cancel',
    'ui.exitConfirm': "Leave the workout? Results won't be saved.",
    'ui.confirm': 'Yes',
    'ui.abort': 'Exit',
    'ui.ready': 'Ready',
    'ui.completed': 'Done',
    'ui.round': 'Round {current} / {total}',
    'ui.trial': 'Trial {current} / {total}',
    'ui.next': 'Next',
    'ui.close': 'Close',
    'ui.levels': 'Levels',
    'ui.back': 'Back',

    'tiers.beginner': 'Beginner',
    'tiers.advanced': 'Advanced',
    'tiers.master': 'Master',

    'levelMap.title': 'Level Map',
    'levelMap.recommended': '▶ Recommended Level',
    'levelMap.lockedToast': 'Get ⭐⭐ on the previous level',

    'result.score': 'Score',
    'result.correct': 'Accuracy',
    'result.rt': 'Reaction',
    'result.ratingChange': 'Rating change',
    'result.level': 'Level',
    'result.summary': 'Summary',
    'result.levelUnlocked': '🔓 Level {level} unlocked!',
    'result.nextLevel': 'Next level ▶',
    'result.levelMap': 'Level Map',
    'result.stars': 'Stars',

    'stats.title': 'Your progress',
    'stats.sessions': 'Total sessions',
    'stats.rating': 'Rating',
    'stats.level': 'Level',
    'stats.best': 'Best score',
    'stats.longestStreak': 'Longest streak',
    'stats.currentStreak': 'Current streak',
    'stats.history': 'Last 20 sessions trend',

    'disclaimer': 'This is a practice-progress metric, not a clinical assessment. Scores reflect improvement on trained tasks and do not measure IQ or medical outcomes.',

    'settings.title': 'Settings',
    'settings.lang': 'Language',
    'settings.sound': 'Sound',
    'settings.soundOn': 'On',
    'settings.soundOff': 'Off',
    'settings.export': 'Export data (JSON)',
    'settings.import': 'Import data',
    'settings.importSuccess': 'Data successfully imported',
    'settings.importError': 'Failed to read file',
    'settings.reset': 'Delete everything',
    'settings.resetConfirm': 'Are you sure? This cannot be undone.',
    'settings.privacy': 'All data is stored only on this device. No account, no transmission.',

    'misc.days': 'days',
    'misc.ms': 'ms',
    'misc.dateLocale': 'en-US',

    'colors.red': 'Red',
    'colors.blue': 'Blue',
    'colors.green': 'Green',
    'colors.yellow': 'Yellow',

    'gameplay.stroopPrompt': 'Select the INK color:',
    'gameplay.speedPrompt': 'Tap the circle!',
    'gameplay.logicPrompt': 'Which number comes next?',
    'gameplay.spatialPrompt': 'Which figure matches? (It may be rotated to any angle, but not flipped like a mirror image)',
    'spatial.refLabel': 'Reference shape',
    'gameplay.tapWhenReady': 'Watch the tiles...'
  }
};

let currentLang = 'ka';

try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved && (saved === 'ka' || saved === 'en')) {
    currentLang = saved;
  }
} catch (e) {
  // localStorage might be unavailable in rare sandbox modes
}

export function getLang() {
  return currentLang;
}

export function setLang(lang) {
  if (lang !== 'ka' && lang !== 'en') return;
  currentLang = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch (e) {}
  document.documentElement.lang = lang;
  window.dispatchEvent(new CustomEvent('gonis:langchange', { detail: { lang } }));
}

export function t(key, params = {}) {
  const dict = catalogs[currentLang] || catalogs.ka;
  let str = dict[key] || catalogs.ka[key] || key;
  for (const [k, v] of Object.entries(params)) {
    str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), v);
  }
  return str;
}
