// Interactive Tutorials & Practice Trials for all 30 games
import { t, getLang } from './i18n.js';
import { getProfile, saveProfile } from './db.js';
import { playCorrect, playWrong, triggerHaptic } from './games/base.js';
import { setupBottomSheetDrag } from './pwa.js';

// Comprehensive Georgian & English Tutorial Definitions for all 30 games
const TUTORIAL_DATA = {
  memory: {
    steps: [
      {
        title: 'დააკვირდი განათებულ უჯრებს',
        titleEn: 'Observe the highlighted tiles',
        desc: 'ეკრანზე რამდენიმე უჯრა განათდება და მალევე გაქრება.',
        descEn: 'Several tiles will illuminate on the grid and quickly disappear.',
        visual: '<div class="tut-grid tut-grid-3"><div class="tut-cell"></div><div class="tut-cell lit"></div><div class="tut-cell"></div><div class="tut-cell lit"></div><div class="tut-cell"></div><div class="tut-cell lit"></div></div>'
      },
      {
        title: 'მონიშნე მათი ადგილმდებარეობა',
        titleEn: 'Recall their positions',
        desc: 'გაიხსენე სად იყო განათებული უჯრები და დააჭირე მათ. თანმიმდევრულ დონეზე შეეხე ანთების რიგითობით.',
        descEn: 'Recall where the illuminated tiles were and tap them. On sequence levels, tap in the exact order they lit up.',
        visual: '<div class="tut-grid tut-grid-3"><div class="tut-cell"></div><div class="tut-cell selected">✓</div><div class="tut-cell"></div><div class="tut-cell selected">✓</div><div class="tut-cell"></div><div class="tut-cell selected">✓</div></div>'
      }
    ],
    practice: {
      prompt: 'საცდელი ცდა: დააჭირე განათებულ უჯრას',
      promptEn: 'Practice trial: Tap the highlighted tile',
      type: 'grid',
      cells: [false, true, false, false],
      target: 1
    }
  },
  attention: {
    steps: [
      {
        title: 'დააკვირდი ასოების ფერს (Stroop)',
        titleEn: 'Focus on the ink color (Stroop)',
        desc: 'ეკრანზე ჩნდება ფერის აღმნიშვნელი სიტყვა, რომელიც სხვა ფერის საღებავით წერია (მაგ. სიტყვა „წითელი“ ლურჯი ფერით).',
        descEn: 'A color word appears written in a different font color (e.g. the word "Red" written in blue ink).',
        visual: '<div class="tut-stroop" style="color: #3b82f6; font-size: 26px; font-weight: bold;">წითელი</div>',
        visualEn: '<div class="tut-stroop" style="color: #3b82f6; font-size: 26px; font-weight: bold;">RED</div>'
      },
      {
        title: 'აირჩიე საღებავის ფერი',
        titleEn: 'Select the ink color',
        desc: 'არ წაიკითხო სიტყვა! დააჭირე ასოების საღებავის ფერს. მხოლოდ იმ შემთხვევაში, თუ ბარათზე გამოჩნდება ნიშანი ↻, აირჩიე სიტყვის მნიშვნელობა.',
        descEn: 'Ignore what the word says! Tap the ink color. Only if the card shows the ↻ icon, choose the word meaning instead.',
        visual: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button">წითელი</button><button class="btn btn-secondary" type="button" style="border-color:#3b82f6;">ლურჯი ✓</button></div>',
        visualEn: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button">Red</button><button class="btn btn-secondary" type="button" style="border-color:#3b82f6;">Blue ✓</button></div>'
      }
    ],
    practice: {
      prompt: 'რა ფერის საღებავით წერია სიტყვა: <span style="color:#3b82f6;font-weight:bold;">წითელი</span>?',
      promptEn: 'What ink color is the word: <span style="color:#3b82f6;font-weight:bold;">RED</span>?',
      options: ['წითელი (სიტყვა)', 'ლურჯი (საღებავი)', 'მწვანე'],
      optionsEn: ['Red (Word)', 'Blue (Ink)', 'Green'],
      correctIndex: 1
    }
  },
  speed: {
    steps: [
      {
        title: 'შეეხე შემცირებად სამიზნეებს',
        titleEn: 'Tap shrinking targets',
        desc: 'არენაზე ჩნდება ლურჯი სამიზნე წრეები, რომლებიც თანდათან პატარავდება. შეეხე მათ გაქრობამდე!',
        descEn: 'Blue circular targets appear in the arena and rapidly shrink. Tap them before they vanish!',
        visual: '<div class="tut-row"><span style="display:inline-block;width:34px;height:34px;border-radius:50%;background:#0a84ff;box-shadow:0 0 10px #0a84ff;"></span> ➔ <span style="display:inline-block;width:20px;height:20px;border-radius:50%;background:#0a84ff;"></span></div>'
      },
      {
        title: 'მოერიდე სატყუარა სამიზნეებს!',
        titleEn: 'Avoid decoy targets!',
        desc: 'წითელ წრეებს ნიშნით ✕ არ შეეხო — ეს მატყუარა სამიზნეებია და ქულას გაკლებს!',
        descEn: 'Never tap red circles marked with ✕ — they are distractors and penalize your score!',
        visual: '<div class="tut-row"><span style="color:#0a84ff;font-weight:bold;">🔵 სამიზნე (შეეხე)</span> | <span style="color:#ef4444;font-weight:bold;">🔴✕ სატყუარა (მოერიდე!)</span></div>',
        visualEn: '<div class="tut-row"><span style="color:#0a84ff;font-weight:bold;">🔵 Target (Tap)</span> | <span style="color:#ef4444;font-weight:bold;">🔴✕ Decoy (Avoid!)</span></div>'
      }
    ],
    practice: {
      prompt: 'ეკრანზე გამოჩნდა ლურჯი სამიზნე 🎯 და წითელი ✕ სატყუარა. რას აკეთებ?',
      promptEn: 'A blue target 🎯 and a red ✕ decoy appear. What do you do?',
      options: ['ვეხები ლურჯ სამიზნეს 🎯', 'ვეხები წითელ ✕-ს'],
      optionsEn: ['Tap the blue target 🎯', 'Tap the red ✕ decoy'],
      correctIndex: 0
    }
  },
  logic: {
    steps: [
      {
        title: 'რიცხვთა მიმდევრობა',
        titleEn: 'Number Sequence',
        desc: 'დააკვირდი რიცხვების მწკრივს და იპოვე მათ შორის კანონზომიერება (მიმატება, გამრავლება ან სხვაობა).',
        descEn: 'Observe the number series and identify the mathematical rule (addition, multiplication, alternating).',
        visual: '<div class="tut-row"><span>2</span> ➔ <span>5</span> (+3) ➔ <span>8</span> (+3) ➔ <span>11</span></div>'
      },
      {
        title: 'გამოთვალე გამოტოვებული რიცხვი',
        titleEn: 'Find the missing term',
        desc: 'იპოვე კითხვის ნიშნის (?) ადგილას გამოტოვებული რიცხვი და აირჩიე სწორი ვარიანტი.',
        descEn: 'Calculate the number that replaces the question mark (?) and choose the correct answer.',
        visual: '<div class="tut-row"><span>2, 5, 8, 11, </span><span class="tut-target" style="color:var(--accent,#0a84ff);font-weight:bold;">? (=14)</span></div>'
      }
    ],
    practice: {
      prompt: 'რა რიცხვი უნდა იყოს შემდეგი: 3, 6, 9, 12, ?',
      promptEn: 'Which number comes next: 3, 6, 9, 12, ?',
      options: ['13', '15', '16'],
      optionsEn: ['13', '15', '16'],
      correctIndex: 1
    }
  },
  spatial: {
    steps: [
      {
        title: 'სამიზნე ფიგურა',
        titleEn: 'Reference figure',
        desc: 'ზემოთ მოცემულია სამიზნე ფიგურა. ქვედა ვარიანტებიდან მხოლოდ ერთია ზუსტად იგივე ფიგურა შემობრუნებული სახით.',
        descEn: 'The reference shape is displayed at the top. Only one of the options below is the exact same shape rotated.',
        visual: '<div class="tut-row"><span style="font-size:24px;">┏━</span> ➔ შემობრუნებული: <span style="font-size:24px;">━┓</span></div>',
        visualEn: '<div class="tut-row"><span style="font-size:24px;">┏━</span> ➔ Rotated: <span style="font-size:24px;">━┓</span></div>'
      },
      {
        title: 'მოერიდე სარკისებურ ანარეკლს',
        titleEn: 'Avoid mirror flips',
        desc: 'სხვა ვარიანტები სარკისებურად გადაბრუნებულია ან შეცვლილია. იპოვე მხოლოდ შემობრუნებული (და არა გადაბრუნებული) ფიგურა.',
        descEn: 'Distractor choices are mirrored or altered. Mentally rotate the shape to find the true non-mirrored match.',
        visual: '<div class="tut-box">მხოლოდ ბრუნვა — არა სარკე!</div>',
        visualEn: '<div class="tut-box">Rotation only — no mirror flip!</div>'
      }
    ],
    practice: {
      prompt: 'რომელია L ფორმის სწორი როტაცია (და არა სარკისებური)?',
      promptEn: 'Which is a valid rotation of L (and not mirrored)?',
      options: ['⅃ (სარკისებური)', '⌐ (შემობრუნებული)', 'Z (სხვა ფორმა)'],
      optionsEn: ['⅃ (Mirrored)', '⌐ (Rotated)', 'Z (Different shape)'],
      correctIndex: 1
    }
  },
  flexibility: {
    steps: [
      {
        title: 'აქტიური წესი',
        titleEn: 'Active matching rule',
        desc: 'ეკრანის ზემოთ ჩანს აქტიური წესი: ფერი (🎨), ფორმა (🔷) ან რაოდენობა (🔢).',
        descEn: 'The top header displays the active matching rule: Color (🎨), Shape (🔷), or Count (🔢).',
        visual: '<div class="tut-box" style="border-color:var(--accent,#0a84ff);font-weight:bold;">წესი: ფორმა 🔷</div>',
        visualEn: '<div class="tut-box" style="border-color:var(--accent,#0a84ff);font-weight:bold;">Rule: Shape 🔷</div>'
      },
      {
        title: 'შეუსაბამე ბარათი',
        titleEn: 'Match target card',
        desc: 'შეუსაბამე ცენტრალური ბარათი ქვედა ბარათებს მხოლოდ მიმდინარე წესით! ყურადღებით იყავი — წესი პერიოდულად იცვლება.',
        descEn: 'Match the center card to the options based solely on the active rule. Stay alert — the rule shifts frequently!',
        visual: '<div class="tut-row"><span>▲▲ (წითელი)</span> ➔ წესი: ფორმა ➔ <span>▲ (ლურჯი) ✓</span></div>',
        visualEn: '<div class="tut-row"><span>▲▲ (Red)</span> ➔ Rule: Shape ➔ <span>▲ (Blue) ✓</span></div>'
      }
    ],
    practice: {
      prompt: 'აქტიური წესია: ფორმა 🔷. ცენტრალური ბარათია [2 წითელი სამკუთხედი ▲▲]. რომელს შეუსაბამებ?',
      promptEn: 'Active rule: Shape 🔷. Center card is [2 Red Triangles ▲▲]. Which do you match?',
      options: ['1 ლურჯ სამკუთხედს [▲] (ფორმა ემთხვევა)', '2 წითელ წრეს [●●] (ფერი და რაოდენობა)'],
      optionsEn: ['1 Blue Triangle [▲] (Shape matches)', '2 Red Circles [●●] (Color/Count match)'],
      correctIndex: 0
    }
  },
  math: {
    steps: [
      {
        title: 'არითმეტიკის დუელი',
        titleEn: 'Chalkboard Duel',
        desc: 'ეკრანზე ჩნდება ორი მათემატიკური გამოსახულება მარცხნივ და მარჯვნივ.',
        descEn: 'Two math expressions appear side-by-side on the chalkboard.',
        visual: '<div class="tut-row"><span class="tut-box">12 + 9 (=21)</span> vs <span class="tut-box">4 × 5 (=20)</span></div>'
      },
      {
        title: 'შეადარე მნიშვნელობები',
        titleEn: 'Compare values',
        desc: 'სწრაფად გამოთვალე ორივე მხარე და აირჩიე: [მარცხენა >], [ტოლია =] ან [< მარჯვენა].',
        descEn: 'Calculate both mentally and tap: [Left >], [Equal =], or [< Right].',
        visual: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button">მარცხენა &gt; ✓</button><button class="btn btn-secondary" type="button">=</button><button class="btn btn-secondary" type="button">&lt; მარჯვენა</button></div>',
        visualEn: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button">Left &gt; ✓</button><button class="btn btn-secondary" type="button">=</button><button class="btn btn-secondary" type="button">&lt; Right</button></div>'
      }
    ],
    practice: {
      prompt: 'შეადარე გამოსახულებები: 8 + 7   vs   3 × 6',
      promptEn: 'Compare expressions: 8 + 7   vs   3 × 6',
      options: ['მარცხენა > (15 > 18)', 'ტოლია =', '< მარჯვენა (15 < 18)'],
      optionsEn: ['Left > (15 > 18)', 'Equal =', '< Right (15 < 18)'],
      correctIndex: 2
    }
  },
  nback: {
    steps: [
      {
        title: 'დაიმახსოვრე სიმბოლოები',
        titleEn: 'Memorize visual symbols',
        desc: 'ეკრანზე სათითაოდ ჩნდება სიმბოლოები (★, ▲, ◆). დაიმახსოვრე მათი მიმდევრობა.',
        descEn: 'Symbols (★, ▲, ◆) appear one by one. Keep the recent sequence in working memory.',
        visual: '<div class="tut-row"><span>★</span> ➔ <span>▲</span> ➔ <span>★</span></div>'
      },
      {
        title: 'შეადარე N ნაბიჯის წინანდელს',
        titleEn: 'Compare N steps back',
        desc: 'დააჭირე „ემთხვევა“-ს, თუ მიმდინარე სიმბოლო ზუსტად ემთხვევა N ნაბიჯის წინ ნაჩვენებ სიმბოლოს.',
        descEn: 'Tap "Match" only when the current symbol matches the one shown exactly N steps ago.',
        visual: '<div class="tut-row"><span>[★] ➔ [▲] ➔ [★] (2-Back: ემთხვევა! ✓)</span></div>',
        visualEn: '<div class="tut-row"><span>[★] ➔ [▲] ➔ [★] (2-Back: Match! ✓)</span></div>'
      }
    ],
    practice: {
      prompt: '2-Back რეჟიმი. სერია: [◆] ➔ [▲] ➔ [◆]. ემთხვევა თუ არა მიმდინარე [◆] 2 ნაბიჯით წინას?',
      promptEn: '2-Back mode. Stream: [◆] ➔ [▲] ➔ [◆]. Does the current [◆] match 2 steps ago?',
      options: ['კი, ემთხვევა (2-Back)', 'არა, განსხვავდება'],
      optionsEn: ['Yes, matches (2-Back)', 'No, different'],
      correctIndex: 0
    }
  },
  divided: {
    steps: [
      {
        title: 'ლიანდაგის დისპეტჩერი',
        titleEn: 'Train Dispatcher',
        desc: 'ფერადი მატარებლები მოძრაობენ რელსებზე. თითოეული უნდა მოხვდეს თავისივე ფერის სადგურში.',
        descEn: 'Colored trains travel along tracks toward matching terminal stations.',
        visual: '<div class="tut-row"><span>🔴 მატარებელი</span> ➔ რელსები ➔ <span>🔴 სადგური</span></div>',
        visualEn: '<div class="tut-row"><span>🔴 Train</span> ➔ Tracks ➔ <span>🔴 Station</span></div>'
      },
      {
        title: 'გადართე ისრები',
        titleEn: 'Toggle junction switches',
        desc: 'შეეხე რელსის გადამრთველებს (1, 2, 3), რათა მიმართულება შეუცვალო მატარებელს შესაბამის სადგურამდე!',
        descEn: 'Tap switch levers (1, 2, 3) to guide each approaching train to its matching color station.',
        visual: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button">გადამრთველი #1</button><button class="btn btn-secondary" type="button">გადამრთველი #2</button></div>',
        visualEn: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button">Switch #1</button><button class="btn btn-secondary" type="button">Switch #2</button></div>'
      }
    ],
    practice: {
      prompt: 'წითელი მატარებელი უახლოვდება გადამრთველს, წითელი სადგური მარჯვნივაა. რას აკეთებ?',
      promptEn: 'A red train approaches a switch; the red station is to the right. What do you do?',
      options: ['ვრთავ ისარს მარჯვენა მიმართულებით', 'ვტოვებ მარცხნივ'],
      optionsEn: ['Switch track to the right', 'Leave it to the left'],
      correctIndex: 0
    }
  },
  language: {
    steps: [
      {
        title: 'არეული ასოები',
        titleEn: 'Scrambled letters',
        desc: 'ეკრანზე გამოჩნდება არეული ასოები, რომლებიც სწორ სიტყვას ქმნიან.',
        descEn: 'Scrambled letter tiles appear on screen forming a valid word.',
        visual: '<div class="tut-row"><span class="tut-box">ზ</span> <span class="tut-box">ე</span> <span class="tut-box">მ</span> ➔ <strong>მზე</strong></div>',
        visualEn: '<div class="tut-row"><span class="tut-box">N</span> <span class="tut-box">U</span> <span class="tut-box">S</span> ➔ <strong>SUN</strong></div>'
      },
      {
        title: 'ააწყვე სწორი სიტყვა',
        titleEn: 'Assemble the word',
        desc: 'დააჭირე ასოებს სწორი თანმიმდევრობით სიტყვის ასაწყობად.',
        descEn: 'Tap the letters in the correct sequence to assemble the target word.',
        visual: '<div class="tut-row"><button class="btn btn-secondary" type="button">მ</button><button class="btn btn-secondary" type="button">ზ</button><button class="btn btn-secondary" type="button">ე</button></div>',
        visualEn: '<div class="tut-row"><button class="btn btn-secondary" type="button">S</button><button class="btn btn-secondary" type="button">U</button><button class="btn btn-secondary" type="button">N</button></div>'
      }
    ],
    practice: {
      prompt: 'რა სიტყვა იკითხება ასოებიდან: [შ], [ვ], [ი], [ლ], [ა]?',
      promptEn: 'What word can be formed from: [P], [A], [P], [E], [L]?',
      options: ['მსხალი', 'ვაშლი', 'ალუბალი'],
      optionsEn: ['Peach', 'Apple', 'Plum'],
      correctIndex: 1
    }
  },
  visual_search: {
    steps: [
      {
        title: 'ფოკუსირდი მონიშნულ ისარზე',
        titleEn: 'Focus on the highlighted arrow',
        desc: 'ეკრანზე ჩნდება ისრების ჯგუფი, სადაც ერთი სამიზნე ისარი მონიშნულია ჩარჩოთი ან ფერით.',
        descEn: 'A group of arrows appears where one target arrow is cued with a highlight box.',
        visual: '<div class="tut-row"><span>▶</span> <span>▶</span> <strong class="tut-target" style="border:2px solid var(--accent,#0a84ff);padding:2px 6px;border-radius:6px;">◀</strong> <span>▶</span> <span>▶</span></div>'
      },
      {
        title: 'მიუთითე მიმართულება D-Pad-ით',
        titleEn: 'Indicate direction with D-Pad',
        desc: 'უგულებელყავი გარშემომყოფი ისრები და დააჭირე მხოლოდ მონიშნული ისრის მიმართულებას (▲, ◀, ▼, ▶).',
        descEn: 'Ignore flanking distractor arrows and tap the exact heading of the cued arrow (▲, ◀, ▼, ▶).',
        visual: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button">▲</button><button class="btn btn-secondary" type="button">◀ ✓</button><button class="btn btn-secondary" type="button">▼</button><button class="btn btn-secondary" type="button">▶</button></div>'
      }
    ],
    practice: {
      prompt: 'რა მიმართულებას უთითებს მონიშნული ისარი: ▶ ▶ [ ◀ ] ▶ ▶ ?',
      promptEn: 'Which direction does the cued arrow point: ▶ ▶ [ ◀ ] ▶ ▶ ?',
      options: ['მარჯვნივ (▶)', 'მარცხნივ (◀)', 'ზემოთ (▲)'],
      optionsEn: ['Right (▶)', 'Left (◀)', 'Up (▲)'],
      correctIndex: 1
    }
  },
  memory_faces: {
    steps: [
      {
        title: 'სახისა და სახელის დაკავშირება',
        titleEn: 'Face and name association',
        desc: 'დააკვირდი ავატარს და დაიმახსოვრე მისი სახელი, პროფესია ან ქალაქი.',
        descEn: 'Study each character avatar and memorize their associated name, profession, or city.',
        visual: '<div class="tut-col"><span>👤</span><strong>ნიკო (არქიტექტორი)</strong></div>',
        visualEn: '<div class="tut-col"><span>👤</span><strong>Nick (Architect)</strong></div>'
      },
      {
        title: 'გახსენება',
        titleEn: 'Recall phase',
        desc: 'როცა სახეს დაინახავ, აირჩიე მისი სწორი სახელი წარმოდგენილი ვარიანტებიდან.',
        descEn: 'When the avatar reappears during the quiz, select the correct matching name.',
        visual: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button">გიორგი</button><button class="btn btn-secondary" type="button" style="border-color:var(--accent,#0a84ff);">ნიკო ✓</button></div>',
        visualEn: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button">George</button><button class="btn btn-secondary" type="button" style="border-color:var(--accent,#0a84ff);">Nick ✓</button></div>'
      }
    ],
    practice: {
      prompt: 'თუ შესწავლის ეტაპზე გაგეცნო „ანა“, ვინ არის ის?',
      promptEn: 'If the study phase introduced "Anna", who is she?',
      options: ['ანა', 'მარიამი'],
      optionsEn: ['Anna', 'Mary'],
      correctIndex: 0
    }
  },
  inhibition: {
    steps: [
      {
        title: 'Go / No-Go რეაქცია',
        titleEn: 'Go / No-Go Reaction',
        desc: 'მწვანე სიგნალზე — დააჭირე სწრაფად (Go). წითელ ნიშანზე, გაჩერების ნიშანზე ან სატყუარაზე — გაჩერდი, არ დააჭირო (No-Go)!',
        descEn: 'Green Go signals: tap quickly. Red targets, triangles, or delayed Stop signals: withhold your tap (No-Go)!',
        visual: '<div class="tut-row"><span style="color:#10b981;font-weight:bold;">🟢 დააჭირე (Go)</span> | <span style="color:#ef4444;font-weight:bold;">🔴 გაჩერდი! (No-Go)</span></div>',
        visualEn: '<div class="tut-row"><span style="color:#10b981;font-weight:bold;">🟢 Tap (Go)</span> | <span style="color:#ef4444;font-weight:bold;">🔴 Hold! (No-Go)</span></div>'
      },
      {
        title: 'აკონტროლე იმპულსი',
        titleEn: 'Impulse Control',
        desc: 'მაღალ დონეებზე ჩნდება ფორმის, ფერის დამთხვევისა და 🛑 გაჩერების წესებიც. არ იმოქმედო ინერციით!',
        descEn: 'Higher levels introduce shape, conditional color-match, and 🛑 Stop-signal cues. Stay focused!',
        visual: '<div class="tut-box" style="border-color:#ef4444;color:#ef4444;font-weight:bold;">🛑 მოთმინება / Restraint</div>',
        visualEn: '<div class="tut-box" style="border-color:#ef4444;color:#ef4444;font-weight:bold;">🛑 Restraint / Hold Fire</div>'
      }
    ],
    practice: {
      prompt: 'ეკრანზე გამოჩნდა 🔴 წითელი ნიშანი. რას აკეთებ?',
      promptEn: 'A 🔴 Red target signal appears. What do you do?',
      options: ['ვაჭერ სწრაფად', 'არ ვაჭერ (ვაჩერებ იმპულსს)'],
      optionsEn: ['Tap immediately', 'Do not tap (Inhibit impulse)'],
      correctIndex: 1
    }
  },
  spatial_path: {
    steps: [
      {
        title: 'ლაბირინთის მარშრუტი',
        titleEn: 'Maze Navigation',
        desc: 'გადაადგილდი ლაბირინთში ისრებით. გაიარე ყველა დანომრილი საკონტროლო წერტილი (1, 2...) ზუსტი თანმიმდევრობით.',
        descEn: 'Navigate the grid with arrows. Visit all numbered checkpoints (1, 2...) in strict sequential order.',
        visual: '<div class="tut-row"><span class="tut-box">1</span> ➔ <span class="tut-box">2</span> ➔ <span class="tut-box">⚑ ფინიში</span></div>',
        visualEn: '<div class="tut-row"><span class="tut-box">1</span> ➔ <span class="tut-box">2</span> ➔ <span class="tut-box">⚑ Finish</span></div>'
      },
      {
        title: 'მიაღწიე დროშას ლიმიტში',
        titleEn: 'Reach exit flag',
        desc: 'ყველა პუნქტის შეგროვების შემდეგ მიდი ფინიშის დროშასთან (⚑) სანამ სვლები ამოგეწურება.',
        descEn: 'After collecting all checkpoints, reach the exit flag (⚑) before running out of moves.',
        visual: '<div class="tut-box">დაიცავი სვლების ლიმიტი!</div>',
        visualEn: '<div class="tut-box">Stay within the step budget!</div>'
      }
    ],
    practice: {
      prompt: 'ლაბირინთშია საკონტროლო პუნქტი [1] და ფინიშის დროშა [⚑]. რა თანმიმდევრობით მოქმედებ?',
      promptEn: 'In the maze there is checkpoint [1] and exit flag [⚑]. What sequence do you follow?',
      options: ['ჯერ გავდივარ [1]-ს, შემდეგ მივდივარ [⚑]-თან', 'პირდაპირ მივდივარ [⚑]-თან'],
      optionsEn: ['First visit [1], then reach [⚑]', 'Head directly to [⚑]'],
      correctIndex: 0
    }
  },
  estimation: {
    steps: [
      {
        title: 'შეაფასე თვალის ერთი გადავლებით',
        titleEn: 'Visual group estimation',
        desc: 'ეკრანზე წამით გამოჩნდება სხვადასხვა ფერის წერტილების ჯგუფები (ლურჯი, ოქროსფერი, მწვანე).',
        descEn: 'Groups of colored dots (blue, amber, green) flash briefly on screen.',
        visual: '<div class="tut-row"><span style="color:#0a84ff;">●●●●●●● (ლურჯი)</span> vs <span style="color:#f59e0b;">●●● (ოქროსფერი)</span></div>',
        visualEn: '<div class="tut-row"><span style="color:#0a84ff;">●●●●●●● (Blue)</span> vs <span style="color:#f59e0b;">●●● (Amber)</span></div>'
      },
      {
        title: 'აირჩიე ყველაზე მრავალრიცხოვანი',
        titleEn: 'Pick the largest group',
        desc: 'დათვლას ვერ მოასწრებ — ინტუიციურად შეაფასე, რომელი ფერის წერტილებია ყველაზე მეტი!',
        descEn: 'Do not count individually — intuitively estimate which color group has the highest quantity.',
        visual: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button" style="border-color:#0a84ff;">ლურჯი ✓</button><button class="btn btn-secondary" type="button">ოქროსფერი</button></div>',
        visualEn: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button" style="border-color:#0a84ff;">Blue ✓</button><button class="btn btn-secondary" type="button">Amber</button></div>'
      }
    ],
    practice: {
      prompt: 'დაფაზეა 14 ლურჯი და 6 ოქროსფერი წერტილი. რომელი ჯგუფია უფრო დიდი?',
      promptEn: 'There are 14 blue dots and 6 amber dots. Which group is larger?',
      options: ['ლურჯი', 'ოქროსფერი'],
      optionsEn: ['Blue', 'Amber'],
      correctIndex: 0
    }
  },
  word_chains: {
    steps: [
      {
        title: 'სემანტიკური დახარისხება',
        titleEn: 'Semantic Categorization',
        desc: 'ეკრანის ცენტრში ჩნდება სიტყვა, ხოლო ქვემოთ — კატეგორიების ყუთები (მაგ. „ცხოველები“, „მცენარეები“).',
        descEn: 'A stimulus word appears, along with category bins below (e.g. "Animals", "Plants").',
        visual: '<div class="tut-col"><div class="tut-box">სიტყვა: „მუხა“</div><div class="tut-row"><span>[ცხოველები]</span> <span>[მცენარეები ✓]</span></div></div>',
        visualEn: '<div class="tut-col"><div class="tut-box">Word: "Oak"</div><div class="tut-row"><span>[Animals]</span> <span>[Plants ✓]</span></div></div>'
      },
      {
        title: 'სწრაფად გადაანაწილე',
        titleEn: 'Sort rapidly',
        desc: 'დააჭირე შესაბამის კატეგორიას. მაღალ დონეებზე ჩნდება უარყოფის წესიც (აირჩიე რასაც სიტყვა არ ეკუთვნის).',
        descEn: 'Tap the correct bin. On higher tiers, negation rules apply (select what the word does NOT belong to).',
        visual: '<div class="tut-box">სწრაფი კატეგორიზაცია</div>',
        visualEn: '<div class="tut-box">Rapid Categorization</div>'
      }
    ],
    practice: {
      prompt: 'რომელ კატეგორიას ეკუთვნის სიტყვა: „მუხა“?',
      promptEn: 'Which category does the word "Oak" belong to?',
      options: ['მცენარეები', 'ცხოველები', 'ტრანსპორტი'],
      optionsEn: ['Plants', 'Animals', 'Vehicles'],
      correctIndex: 0
    }
  },
  color_flow: {
    steps: [
      {
        title: 'ფერების ნაკადი და მილები',
        titleEn: 'Pipeline routing',
        desc: 'ფერადი წვეთები მოძრაობს მილების ქსელში ქვემოთ მდებარე კოლბებისკენ.',
        descEn: 'Colored droplets descend through a branched piping network toward matching flasks.',
        visual: '<div class="tut-row"><span>🔵 წვეთი</span> ➔ მილები ➔ <span>🔵 კოლბა</span></div>',
        visualEn: '<div class="tut-row"><span>🔵 Droplet</span> ➔ Pipes ➔ <span>🔵 Flask</span></div>'
      },
      {
        title: 'გადართე სარქველები',
        titleEn: 'Toggle junction gates',
        desc: 'შეეხე სარქველებს (1, 2, 3), რათა შეცვალო ნაკადის გზა და თითოეული წვეთი თავისივე ფერის კოლბაში ჩაუშვა!',
        descEn: 'Toggle junction gates (1, 2, 3) to route each droplet to its matching colored collection flask.',
        visual: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button">სარქველი 1</button><button class="btn btn-secondary" type="button">სარქველი 2</button></div>',
        visualEn: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button">Valve 1</button><button class="btn btn-secondary" type="button">Valve 2</button></div>'
      }
    ],
    practice: {
      prompt: 'ლურჯი წვეთი უახლოვდება სარქველს, ლურჯი კოლბა მარცხნივაა. რას აკეთებ?',
      promptEn: 'A blue droplet approaches a valve; the blue flask is to the left. What do you do?',
      options: ['ვრთავ სარქველს მარცხნივ', 'ვრთავ მარჯვნივ'],
      optionsEn: ['Toggle valve to the left', 'Toggle to the right'],
      correctIndex: 0
    }
  },
  rhythm_tempo: {
    steps: [
      {
        title: 'შეინარჩუნე ტემპი',
        titleEn: 'Keep the beat',
        desc: 'მოუსმინე მეტრონომის რიტმულ დარტყმებს და აჰყევი თითის დაჭერით.',
        descEn: 'Listen to the metronome pulse and tap along in tight synchronization.',
        visual: '<div class="tut-row"><span>♪</span><span>♪</span><span>♪</span></div>'
      },
      {
        title: 'გააგრძელე სიჩუმეშიც',
        titleEn: 'Maintain internal tempo',
        desc: 'როცა ხმა გაჩერდება, გააგრძელე იგივე ტემპით დაჭერა შინაგანი შეგრძნებით.',
        descEn: 'When the metronome mutes, keep tapping at the exact same tempo using internal timing.',
        visual: '<div class="tut-box">დარტყმა ზუსტ ინტერვალში</div>',
        visualEn: '<div class="tut-box">Tap on steady intervals</div>'
      }
    ],
    practice: {
      prompt: 'როგორ უნდა აჰყვე რიტმს?',
      promptEn: 'How should you synchronize with the rhythm?',
      options: ['რაც შეიძლება სწრაფად', 'მუდმივი თანაბარი ინტერვალით'],
      optionsEn: ['As fast as possible', 'At a steady, even tempo'],
      correctIndex: 1
    }
  },
  spatial_folding: {
    steps: [
      {
        title: 'ქაღალდის კეცვა და გახვრეტა',
        titleEn: 'Paper folding and punch hole',
        desc: 'წარმოიდგინე ქაღალდი, რომელიც იკეცება და ერთ ან მეტ ადგილას ნახვრეტი კეთდება.',
        descEn: 'Visualize a square paper sheet folded along creases and punched with holes.',
        visual: '<div class="tut-row"><div class="tut-box">კეცვა ➔ 🕳️</div></div>',
        visualEn: '<div class="tut-row"><div class="tut-box">Fold ➔ 🕳️</div></div>'
      },
      {
        title: 'გაშლა გონებაში',
        titleEn: 'Unfolding in mind',
        desc: 'სად აღმოჩნდება ნახვრეტები ქაღალდის სრულად გაშლის შემდეგ?',
        descEn: 'Mentally unfold the sheet and determine where all punched holes will reflect.',
        visual: '<div class="tut-grid tut-grid-2"><div class="tut-cell">🕳️</div><div class="tut-cell">🕳️</div></div>'
      }
    ],
    practice: {
      prompt: 'შუაზე გაკეცილ ფურცელზე 1 ნახვრეტის გაკეთების შემდეგ, გაშლისას რამდენი ნახვრეტი იქნება?',
      promptEn: 'If a sheet folded in half is punched with 1 hole, how many holes appear when unfolded?',
      options: ['1', '2', '4'],
      optionsEn: ['1', '2', '4'],
      correctIndex: 1
    }
  },
  prioritizer: {
    steps: [
      {
        title: 'წნევის მატება',
        titleEn: 'Pressure build-up',
        desc: 'რამდენიმე წნევის სენსორი ერთდროულად ივსება 0%-დან 100%-მდე.',
        descEn: 'Multiple pressure gauges steadily rise from 0% to 100% at varying rates.',
        visual: '<div class="tut-row"><div class="tut-box">სენსორი A: 40%</div> <div class="tut-box" style="border-color:#ef4444;color:#ef4444;font-weight:bold;">სენსორი B: 85% (კრიტიკული!)</div></div>',
        visualEn: '<div class="tut-row"><div class="tut-box">Gauge A: 40%</div> <div class="tut-box" style="border-color:#ef4444;color:#ef4444;font-weight:bold;">Gauge B: 85% (Critical!)</div></div>'
      },
      {
        title: 'განმუხტე კრიტიკულ ზონაში (VENT)',
        titleEn: 'Vent in the danger zone',
        desc: 'დააჭირე VENT-ს, როცა წნევა 70%-99% ზონაშია მაქსიმალური ქულისთვის. არ დაუშვა 100%-მდე გადავსება!',
        descEn: 'Tap VENT when pressure reaches 70%-99% for maximum points. Do not let any gauge hit 100% overflow!',
        visual: '<div class="tut-box" style="background:#ef4444;color:#fff;font-weight:bold;">VENT (განმუხტვა) ⚡</div>',
        visualEn: '<div class="tut-box" style="background:#ef4444;color:#fff;font-weight:bold;">VENT ⚡</div>'
      }
    ],
    practice: {
      prompt: 'სენსორი A: 25%, სენსორი B: 88% (კრიტიკული). რომელს განმუხტავ პირველ რიგში?',
      promptEn: 'Gauge A is at 25%, Gauge B is at 88% (critical). Which should you vent first?',
      options: ['სენსორ B-ს (88%)', 'სენსორ A-ს (25%)'],
      optionsEn: ['Gauge B (88%)', 'Gauge A (25%)'],
      correctIndex: 0
    }
  },
  tower: {
    steps: [
      {
        title: 'მიაღწიე სამიზნე კოშკს',
        titleEn: 'Match target tower',
        desc: 'ზემოთ ნაჩვენებია სამიზნე განლაგება. შენი მიზანია ბურთების გადატანით მიიღო ზუსტად იგივე კოშკი.',
        descEn: 'The target arrangement is displayed above. Move balls to match the target peg configuration.',
        visual: '<div class="tut-row"><span>სამიზნე: 🔴 ზემოთ, 🟢 ქვემოთ</span></div>',
        visualEn: '<div class="tut-row"><span>Target: 🔴 Top, 🟢 Bottom</span></div>'
      },
      {
        title: 'გადაადგილდება მხოლოდ ზედა ბურთი!',
        titleEn: 'Only top ball moves',
        desc: 'სვეტზე დაჭერისას იხსნება მხოლოდ ზედა ბურთი. დააჭირე მეორე სვეტს მის დასადებად. იმოქმედე მინიმალურ სვლებში!',
        descEn: 'Clicking a peg lifts its uppermost ball. Click another peg to place it. Solve in minimal moves!',
        visual: '<div class="tut-box">მხოლოდ ზედა ბურთის გადატანა</div>',
        visualEn: '<div class="tut-box">Move top ball only</div>'
      }
    ],
    practice: {
      prompt: 'სვეტზე დევს: ქვემოთ წითელი, ზემოთ ლურჯი ბურთი. რომელი ბურთი გადაადგილდება პირველი?',
      promptEn: 'A peg holds: red ball below, blue ball above. Which ball moves first?',
      options: ['ზედა (ლურჯი) ბურთი', 'ქვედა (წითელი) ბურთი'],
      optionsEn: ['Top (blue) ball', 'Bottom (red) ball'],
      correctIndex: 0
    }
  },
  raven: {
    steps: [
      {
        title: '3x3 პროგრესული მატრიცა',
        titleEn: '3x3 Progressive Matrix',
        desc: 'ფიგურები იცვლება როგორც ჰორიზონტალურად, ისე ვერტიკალურად მკაცრი ლოგიკით.',
        descEn: 'Shapes transform across rows and columns according to logical visual rules.',
        visual: '<div class="tut-grid tut-grid-3"><div class="tut-cell">○</div><div class="tut-cell">◐</div><div class="tut-cell">●</div></div>'
      },
      {
        title: 'ამოიცანი გამოტოვებული კვადრატი',
        titleEn: 'Find the missing cell',
        desc: 'ქვედა მარჯვენა უჯრა ცარიელია. აირჩიე ვარიანტებიდან ერთადერთი სწორი ფიგურა.',
        descEn: 'The bottom-right cell is empty. Deduce the transformation and select the fitting option.',
        visual: '<div class="tut-row"><button class="btn btn-secondary" type="button">A</button><button class="btn btn-secondary" type="button" style="border-color:var(--accent,#0a84ff);">B ✓</button></div>'
      }
    ],
    practice: {
      prompt: 'თუ მწკრივშია: [1 ხაზი] ➔ [2 ხაზი] ➔ [?], რა უნდა იყოს ბოლოს?',
      promptEn: 'If a row has: [1 line] ➔ [2 lines] ➔ [?], what should complete it?',
      options: ['1 ხაზი', '3 ხაზი'],
      optionsEn: ['1 line', '3 lines'],
      correctIndex: 1
    }
  },
  mot: {
    steps: [
      {
        title: 'დააკვირდი ლურჯ სამიზნეებს',
        titleEn: 'Observe blue targets',
        desc: 'დასაწყისში რამდენიმე ბურთი აინთება ლურჯად — ესენი შენი სამიზნეებია.',
        descEn: 'At the start, target balls light up in blue — memorize which ones they are.',
        visual: '<div class="tut-row"><span style="color:#0a84ff;font-size:24px;">● ●</span> <span style="font-size:24px;">● ● ●</span></div>'
      },
      {
        title: 'ადევნე თვალი მოძრაობისას',
        titleEn: 'Track during movement',
        desc: 'ყველა ბურთი ერთნაირი გახდება და დაიწყებს მოძრაობას. როცა გაჩერდებიან, მონიშნე სამიზნეები.',
        descEn: 'All balls turn identical and move rapidly. When they stop, click to select the original targets.',
        visual: '<div class="tut-box">არ მოაცილო თვალი! 👀</div>',
        visualEn: '<div class="tut-box">Keep your eyes on them! 👀</div>'
      }
    ],
    practice: {
      prompt: 'როდის უნდა მონიშნო სამიზნე ბურთები?',
      promptEn: 'When do you select the target balls?',
      options: ['მოძრაობის დროს', 'როცა მოძრაობა დასრულდება და გაჩერდებიან'],
      optionsEn: ['While they are moving', 'After they stop moving'],
      correctIndex: 1
    }
  },
  codebreaker: {
    steps: [
      {
        title: 'საიდუმლო ფერთა კოდი',
        titleEn: 'Secret color code',
        desc: 'შენი ამოცანაა გამოიცნო ფარული კოდი მინიმალურ ცდებში.',
        descEn: 'Deduce the hidden color sequence within a limited number of attempts.',
        visual: '<div class="tut-row"><span style="color:#ef4444;">●</span><span style="color:#3b82f6;">●</span><span style="color:#10b981;">●</span><span style="color:#f59e0b;">●</span></div>'
      },
      {
        title: 'წაიკითხე მინიშნებები',
        titleEn: 'Interpret feedback clues',
        desc: '🟢 მწვანე: სწორი ფერი სწორ ადგილას. 🟡 ყვითელი: სწორი ფერი, მაგრამ სხვა ადგილას.',
        descEn: '🟢 Green: correct color in correct position. 🟡 Amber: correct color but wrong position.',
        visual: '<div class="tut-row"><span>🟢 სწორი ადგილი</span> | <span>🟡 სხვა ადგილი</span></div>',
        visualEn: '<div class="tut-row"><span>🟢 Exact match</span> | <span>🟡 Wrong spot</span></div>'
      }
    ],
    practice: {
      prompt: 'რას ნიშნავს 🟢 მწვანე მინიშნება?',
      promptEn: 'What does a 🟢 green peg clue mean?',
      options: ['ფერიც სწორია და ადგილიც', 'ეს ფერი კოდში საერთოდ არ არის'],
      optionsEn: ['Correct color and position', 'Color is not in the code'],
      correctIndex: 0
    }
  },
  ospan: {
    steps: [
      {
        title: 'გამოთვალე და დაიმახსოვრე',
        titleEn: 'Verify and memorize',
        desc: 'ჯერ შეამოწმე განტოლების (ან სიმეტრიის) სისწორე (სწორია/მცდარი), შემდეგ კი დაიმახსოვრე გამოჩენილი ასო.',
        descEn: 'Verify whether the equation (or symmetry pattern) is true or false, then memorize the flashed letter.',
        visual: '<div class="tut-col"><div>(4 × 2) - 1 = 7 ? [სწორია]</div><div class="tut-target">ასო: „მ“</div></div>',
        visualEn: '<div class="tut-col"><div>(4 × 2) - 1 = 7 ? [True]</div><div class="tut-target">Letter: "M"</div></div>'
      },
      {
        title: 'გაიხსენე ასოების სერია',
        titleEn: 'Recall letter sequence',
        desc: 'რამდენიმე ტურის შემდეგ, აირჩიე ყველა დამახსოვრებული ასო ზუსტი რიგითობით (ან უკუღმა მაღალ დონეზე).',
        descEn: 'After the sequence ends, tap the recalled letters in exact order (or reverse on master levels).',
        visual: '<div class="tut-row"><span>მ</span> ➔ <span>კ</span> ➔ <span>ლ</span></div>',
        visualEn: '<div class="tut-row"><span>M</span> ➔ <span>K</span> ➔ <span>L</span></div>'
      }
    ],
    practice: {
      prompt: 'თუ განტოლების შემდეგ გამოჩნდა ასო „ბ“, რა უნდა ქნა?',
      promptEn: 'When a letter appears after an equation, what should you do?',
      options: ['დავივიწყო', 'დავიმახსოვრო შემდგომი გახსენებისთვის'],
      optionsEn: ['Ignore it', 'Memorize it for recall'],
      correctIndex: 1
    }
  },
  syllogism: {
    steps: [
      {
        title: 'ლოგიკური დებულებები',
        titleEn: 'Logical premises',
        desc: 'წაიკითხე წინადადებები (მაგ. „გიორგი ნინოზე მაღალია. ნინო დათოზე მაღალია.“)',
        descEn: 'Read the premises (e.g. "George is taller than Nina. Nina is taller than David.")',
        visual: '<div class="tut-box">A &gt; B და B &gt; C</div>',
        visualEn: '<div class="tut-box">A &gt; B and B &gt; C</div>'
      },
      {
        title: 'გამოიტანე ლოგიკური დასკვნა',
        titleEn: 'Deduce conclusion',
        desc: 'უპასუხე კითხვას: „ვინ არის ყველაზე მაღალი?“ ➔ გიორგი.',
        descEn: 'Answer the question: "Who is the tallest?" ➔ George.',
        visual: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button" style="border-color:var(--accent,#0a84ff);">გიორგი ✓</button><button class="btn btn-secondary" type="button">დათო</button></div>',
        visualEn: '<div class="tut-arrow-keys"><button class="btn btn-secondary" type="button" style="border-color:var(--accent,#0a84ff);">George ✓</button><button class="btn btn-secondary" type="button">David</button></div>'
      }
    ],
    practice: {
      prompt: 'თუ კატა ძაღლზე სწრაფია, ხოლო ძაღლი კუზე სწრაფია — ვინ არის ყველაზე სწრაფი?',
      promptEn: 'If Cat is faster than Dog, and Dog is faster than Turtle — who is fastest?',
      options: ['კუ', 'ძაღლი', 'კატა'],
      optionsEn: ['Turtle', 'Dog', 'Cat'],
      correctIndex: 2
    }
  },
  set_game: {
    steps: [
      {
        title: 'რა არის სეტი (SET)?',
        titleEn: 'What is a SET?',
        desc: '3 ბარათი ქმნის სეტს, თუ თითოეული ნიშანი (ფორმა, ფერი, რაოდენობა, შევსება) არის ან ყველაში ერთნაირი, ან ყველაში განსხვავებული!',
        descEn: '3 cards form a SET if each attribute (shape, color, count, shading) is all the same or all different across the three cards!',
        visual: '<div class="tut-row"><span>▲</span> <span>▲▲</span> <span>▲▲▲</span> (რაოდენობა განსხვავებული, ფორმა ერთნაირი)</div>',
        visualEn: '<div class="tut-row"><span>▲</span> <span>▲▲</span> <span>▲▲▲</span> (Count all different, shape all same)</div>'
      },
      {
        title: 'იპოვე 3 შესაბამისი ბარათი',
        titleEn: 'Find 3 valid cards',
        desc: 'თუ ორ ბარათზე წითელია და ერთზე ლურჯი — ეს სეტი არ არის! ყველა ერთნაირი ან ყველა განსხვავებული უნდა იყოს.',
        descEn: 'If two cards are red and one is blue, they do not form a set! Every feature must be all-same or all-different.',
        visual: '<div class="tut-box">ყველა ერთნაირი ან ყველა განსხვავებული!</div>',
        visualEn: '<div class="tut-box">All same or all different!</div>'
      }
    ],
    practice: {
      prompt: 'ორი ბარათი წითელია, მესამე კი მწვანე. ქმნიან თუ არა ისინი ვალიდურ ფერთა სეტს?',
      promptEn: 'Two cards are red and the third is green. Do their colors form a valid set?',
      options: ['კი, ქმნიან', 'არა (უნდა იყოს ან 3-ვე ერთნაირი, ან 3-ვე სხვადასხვა)'],
      optionsEn: ['Yes, they do', 'No (must be all 3 same or all 3 different)'],
      correctIndex: 1
    }
  },
  cube_net: {
    steps: [
      {
        title: 'შლილიდან კუბამდე',
        titleEn: 'From 2D net to 3D cube',
        desc: 'წარმოიდგინე როგორ იკეცება 2D შლილი 3D კუბად.',
        descEn: 'Mentally fold the 2D unfolded net into a 3D six-sided cube.',
        visual: '<div class="tut-row"><span>2D შლილი ⊞</span> ➔ <span>3D კუბი 🎲</span></div>',
        visualEn: '<div class="tut-row"><span>2D Net ⊞</span> ➔ <span>3D Cube 🎲</span></div>'
      },
      {
        title: 'შეამოწმე მეზობელი წახნაგები',
        titleEn: 'Inspect adjacent faces',
        desc: 'მოპირდაპირე წახნაგები ერთდროულად ვერ გამოჩნდება! აირჩიე კუბი, რომელიც სწორად იკეცება.',
        descEn: 'Opposite faces can never be visible simultaneously. Deduce the correct folded cube or roll orientation.',
        visual: '<div class="tut-box">მოპირდაპირე წახნაგები ერთად არ ჩანს</div>',
        visualEn: '<div class="tut-box">Opposite faces never meet</div>'
      }
    ],
    practice: {
      prompt: 'შეიძლება თუ არა კუბის ზედა და ქვედა (მოპირდაპირე) წახნაგები ერთად ჩანდეს ერთ ხედში?',
      promptEn: 'Can the top and bottom (opposite) faces of a cube both be visible in one view?',
      options: ['კი, შეიძლება', 'არა, შეუძლებელია'],
      optionsEn: ['Yes, possible', 'No, impossible'],
      correctIndex: 1
    }
  },
  pasat: {
    steps: [
      {
        title: 'ჯაჭვური შეკრება',
        titleEn: 'Paced Serial Addition',
        desc: 'ეკრანზე რიგრიგობით ჩნდება ციფრები. შენი მიზანია შეკრიბო მიმდინარე ციფრი წინა ციფრთან!',
        descEn: 'Single digits appear in steady sequence. Add the current digit to the immediately preceding digit.',
        visual: '<div class="tut-row"><span>3</span> ➔ <span>5</span> (პასუხი: 3 + 5 = 8) ➔ <span>2</span> (პასუხი: 5 + 2 = 7)</div>',
        visualEn: '<div class="tut-row"><span>3</span> ➔ <span>5</span> (Ans: 3 + 5 = 8) ➔ <span>2</span> (Ans: 5 + 2 = 7)</div>'
      },
      {
        title: 'დაივიწყე ჯამი — დაიმახსოვრე ციფრი!',
        titleEn: 'Remember the digit, not the sum!',
        desc: 'არ შეკრიბო მიღებულ ჯამთან! დაიმახსოვრე უშუალოდ ის ციფრი, რომელიც ახლახან გამოჩნდა.',
        descEn: 'Never add to the previous sum! Always add the current digit to the previous individual digit.',
        visual: '<div class="tut-box">მიმდინარე + წინა ციფრი</div>',
        visualEn: '<div class="tut-box">Current + Previous digit</div>'
      }
    ],
    practice: {
      prompt: 'პირველი ციფრი იყო 4, ახლა გამოჩნდა 3. რა არის პასუხი?',
      promptEn: 'First digit was 4, now 3 appears. What is the answer?',
      options: ['4', '7', '12'],
      optionsEn: ['4', '7', '12'],
      correctIndex: 1
    }
  },
  simon: {
    steps: [
      {
        title: 'მოუსმინე და დააკვირდი',
        titleEn: 'Watch and listen',
        desc: 'ფერადი ღილაკები თანმიმდევრობით აინთება და გამოსცემს ბგერებს.',
        descEn: 'Colored pads light up in sequence and play distinctive tones.',
        visual: '<div class="tut-row"><span style="color:#ef4444;">🔴</span> ➔ <span style="color:#3b82f6;">🔵</span> ➔ <span style="color:#10b981;">🟢</span></div>'
      },
      {
        title: 'გაიმეორე ზუსტი მელოდია',
        titleEn: 'Repeat sequence',
        desc: 'როცა შენი ჯერი დადგება, დააჭირე ღილაკებს იმავე თანმიმდევრობით (უკუმიმდევრობის დონეზე — ბოლოდან პირველისკენ).',
        descEn: 'When it is your turn, tap the pads in the same sequence (or in reverse for reverse levels).',
        visual: '<div class="tut-box">შენი ჯერია! 🎵</div>',
        visualEn: '<div class="tut-box">Your turn! 🎵</div>'
      }
    ],
    practice: {
      prompt: 'თუ აინთო [წითელი] და შემდეგ [ლურჯი], რომელს აჭერ პირველად?',
      promptEn: 'If [Red] lit up and then [Blue], which do you tap first?',
      options: ['წითელს', 'ლურჯს'],
      optionsEn: ['Red', 'Blue'],
      correctIndex: 0
    }
  }
};

export async function hasSeenTutorial(gameId) {
  const profile = await getProfile();
  const seen = (profile && profile.seenTutorials) || [];
  return seen.includes(gameId);
}

export async function markTutorialSeen(gameId) {
  const profile = await getProfile();
  if (!profile) return;
  if (!Array.isArray(profile.seenTutorials)) profile.seenTutorials = [];
  if (!profile.seenTutorials.includes(gameId)) {
    profile.seenTutorials.push(gameId);
    await saveProfile(profile);
  }
}

let activeTutorialCleanup = null;

export function closeTutorialIfOpen() {
  if (activeTutorialCleanup) {
    activeTutorialCleanup();
    return true;
  }
  return false;
}

export function openTutorial(gameId, onFinish, allowSkip = true) {
  const modal = document.getElementById('modal-game-tutorial');
  const body = document.getElementById('modal-tutorial-body');
  const closeBtn = document.getElementById('btn-close-game-tutorial');
  if (!modal || !body) {
    if (onFinish) onFinish();
    return;
  }

  const isEn = getLang() === 'en';
  const data = TUTORIAL_DATA[gameId] || {
    steps: [
      {
        title: t('games.names.' + gameId),
        titleEn: t('games.names.' + gameId),
        desc: t('games.desc.' + gameId),
        descEn: t('games.desc.' + gameId),
        visual: ''
      }
    ],
    practice: null
  };

  let currentStep = 0;
  const totalSteps = data.steps.length + (data.practice ? 1 : 0);
  let isPracticeCompleted = false;
  let isClosed = false;
  const activeTimers = new Set();

  function safeTimer(fn, ms) {
    const id = setTimeout(() => {
      activeTimers.delete(id);
      if (!isClosed) fn();
    }, ms);
    activeTimers.add(id);
    return id;
  }

  function clearAllTimers() {
    for (const id of activeTimers) clearTimeout(id);
    activeTimers.clear();
  }

  async function closeModal(invokeFinish = true) {
    if (isClosed) return;
    isClosed = true;
    clearAllTimers();
    document.removeEventListener('keydown', onKeyDown);
    activeTutorialCleanup = null;
    modal.classList.remove('active');
    try {
      await markTutorialSeen(gameId);
    } catch (e) {}
    if (invokeFinish && onFinish) {
      try {
        onFinish();
      } catch (err) {
        console.error('Error starting game after tutorial:', err);
      }
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal(true);
    }
  }

  activeTutorialCleanup = () => closeModal(false);
  document.addEventListener('keydown', onKeyDown);
  setupBottomSheetDrag('.game-tutorial-dialog', modal, () => closeModal(true));

  if (closeBtn) closeBtn.onclick = (e) => { if (e) e.preventDefault(); closeModal(true); };
  modal.onclick = (e) => {
    if (e.target === modal) closeModal(true);
  };

  function render() {
    clearAllTimers();
    if (currentStep < data.steps.length) {
      const step = data.steps[currentStep];
      const title = isEn && step.titleEn ? step.titleEn : step.title;
      const desc = isEn && step.descEn ? step.descEn : step.desc;
      const visualHtml = isEn && step.visualEn ? step.visualEn : step.visual;
      const prevLabel = t('ui.back');
      const skipLabel = t('tutorial.skip');
      const nextLabel = currentStep === totalSteps - 1 ? t('tutorial.startGame') : t('tutorial.next');

      body.innerHTML = `
        <div class="tut-header">
          <span class="domain-tag">${t('domains.' + gameId) || gameId}</span>
          <h2 id="modal-tutorial-title" class="tut-title">${title}</h2>
          <div class="tut-dots">
            ${Array.from({ length: totalSteps }).map((_, i) => `
              <span class="tut-dot ${i === currentStep ? 'active' : (i < currentStep ? 'done' : '')}"></span>
            `).join('')}
          </div>
        </div>

        <div class="tut-content">
          ${visualHtml ? `<div class="tut-visual-card card">${visualHtml}</div>` : ''}
          <p class="tut-desc">${desc}</p>
        </div>

        <div class="tut-actions">
          ${currentStep > 0 ? `<button type="button" id="btn-tut-prev" class="btn btn-secondary">${prevLabel}</button>` : ''}
          ${allowSkip ? `<button type="button" id="btn-tut-skip" class="btn btn-subtle">${skipLabel}</button>` : ''}
          <button type="button" id="btn-tut-next" class="btn btn-primary">${nextLabel}</button>
        </div>
      `;

      const prevBtn = body.querySelector('#btn-tut-prev');
      const nextBtn = body.querySelector('#btn-tut-next');
      const skipBtn = body.querySelector('#btn-tut-skip');

      if (prevBtn) prevBtn.onclick = (e) => { if (e) e.preventDefault(); currentStep--; render(); };
      if (skipBtn) skipBtn.onclick = (e) => { if (e) e.preventDefault(); closeModal(true); };
      if (nextBtn) nextBtn.onclick = (e) => {
        if (e) e.preventDefault();
        currentStep++;
        if (currentStep >= totalSteps) {
          closeModal(true);
        } else {
          render();
        }
      };
    } else {
      const prac = data.practice;
      const isGrid = prac.type === 'grid';
      const pracPrompt = isEn && prac.promptEn ? prac.promptEn : prac.prompt;
      const tagLabel = t('tutorial.practiceLabel');
      const mainTitle = t('tutorial.tryPractice');
      const defaultHint = isGrid ? t('tutorial.tapHighlighted') : t('tutorial.tapToTest');
      const startLabel = t('tutorial.startGame');

      body.innerHTML = `
        <div class="tut-header">
          <span class="domain-tag">${tagLabel}</span>
          <h2 id="modal-tutorial-title" class="tut-title">${mainTitle}</h2>
          <div class="tut-dots">
            ${Array.from({ length: totalSteps }).map((_, i) => `
              <span class="tut-dot ${i === currentStep ? 'active' : 'done'}"></span>
            `).join('')}
          </div>
        </div>

        <div class="tut-content">
          <p class="tut-prompt-text">${pracPrompt}</p>
          <div class="tut-practice-hint" id="tut-prac-hint">${defaultHint}</div>
          <div class="tut-practice-options" id="tut-prac-options"></div>
          <div class="tut-feedback" id="tut-feedback"></div>
        </div>

        <div class="tut-actions">
          <button type="button" id="btn-tut-prev" class="btn btn-secondary">${t('ui.back')}</button>
          <button type="button" id="btn-tut-start" class="btn btn-primary ${isPracticeCompleted ? 'btn-pulse' : ''}">${startLabel}</button>
        </div>
      `;

      const optContainer = body.querySelector('#tut-prac-options');
      const feedbackEl = body.querySelector('#tut-feedback');
      const hintEl = body.querySelector('#tut-prac-hint');
      const startBtn = body.querySelector('#btn-tut-start');
      const prevBtn = body.querySelector('#btn-tut-prev');

      if (prevBtn) prevBtn.onclick = (e) => { if (e) e.preventDefault(); currentStep--; render(); };
      if (startBtn) startBtn.onclick = (e) => { if (e) e.preventDefault(); closeModal(true); };

      if (isGrid && Array.isArray(prac.cells)) {
        const gridWrap = document.createElement('div');
        gridWrap.className = 'tut-practice-grid';
        const gridCells = [];

        prac.cells.forEach((_, idx) => {
          const cell = document.createElement('button');
          cell.type = 'button';
          const isTarget = idx === prac.target;
          cell.className = 'tut-cell' + (isTarget ? ' lit' : '');
          cell.setAttribute('aria-label', `${idx + 1}`);
          if (isTarget) {
            cell.innerHTML = '<span class="cell-tap-hint" aria-hidden="true">👆</span>';
          }
          gridCells.push(cell);

          cell.onclick = (e) => {
            if (e) e.preventDefault();
            if (isPracticeCompleted) return;
            if (isTarget) {
              isPracticeCompleted = true;
              gridCells.forEach(c => { c.disabled = true; });
              cell.classList.remove('lit');
              cell.classList.add('selected');
              cell.textContent = '✓';
              if (hintEl) {
                hintEl.textContent = t('tutorial.feedbackGridDone');
                hintEl.className = 'tut-practice-hint success';
              }
              feedbackEl.textContent = t('tutorial.feedbackGridDone');
              feedbackEl.className = 'tut-feedback success';
              playCorrect();
              triggerHaptic('success');
              if (startBtn) {
                startBtn.classList.add('btn-pulse');
              }
            } else {
              cell.classList.add('error');
              feedbackEl.textContent = t('tutorial.feedbackWrong');
              feedbackEl.className = 'tut-feedback error';
              playWrong();
              triggerHaptic('error');
              safeTimer(() => cell.classList.remove('error'), 450);
            }
          };
          gridWrap.appendChild(cell);
        });
        optContainer.appendChild(gridWrap);
      } else if (prac.options) {
        const optionsList = isEn && prac.optionsEn ? prac.optionsEn : prac.options;
        const optionBtns = [];
        optionsList.forEach((optText, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn-secondary tut-prac-btn';
          btn.innerHTML = optText;
          optionBtns.push(btn);

          btn.onclick = (e) => {
            if (e) e.preventDefault();
            if (isPracticeCompleted) return;
            if (idx === prac.correctIndex) {
              isPracticeCompleted = true;
              optionBtns.forEach(b => { b.disabled = true; });
              btn.classList.add('btn-correct');
              if (hintEl) {
                hintEl.textContent = t('tutorial.feedbackCorrect');
                hintEl.className = 'tut-practice-hint success';
              }
              feedbackEl.textContent = t('tutorial.feedbackCorrect');
              feedbackEl.className = 'tut-feedback success';
              playCorrect();
              triggerHaptic('success');
              if (startBtn) {
                startBtn.classList.add('btn-pulse');
              }
            } else {
              btn.classList.add('btn-wrong');
              feedbackEl.textContent = t('tutorial.feedbackWrong');
              feedbackEl.className = 'tut-feedback error';
              playWrong();
              triggerHaptic('error');
              safeTimer(() => btn.classList.remove('btn-wrong'), 500);
            }
          };
          optContainer.appendChild(btn);
        });
      }
    }
  }

  render();
  modal.classList.add('active');
}
