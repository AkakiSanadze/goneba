// Interactive Tutorials & Practice Trials for all 30 games
import { t, getLang } from './i18n.js';
import { getProfile, saveProfile } from './db.js';
import { playCorrect, playWrong, triggerHaptic } from './games/base.js';

// Tutorial definitions for all 30 games
const TUTORIAL_DATA = {
  memory: {
    steps: [
      {
        title: 'დააკვირდი განათებულ უჯრებს',
        desc: 'ეკრანზე რამდენიმე უჯრა განათდება და მალევე გაქრება.',
        visual: '<div class="tut-grid tut-grid-3"><div class="tut-cell"></div><div class="tut-cell lit"></div><div class="tut-cell"></div><div class="tut-cell lit"></div><div class="tut-cell"></div><div class="tut-cell lit"></div></div>'
      },
      {
        title: 'მონიშნე მათი ადგილმდებარეობა',
        desc: 'გაიხსენე სად იყო განათებული უჯრები და დააჭირე მათ.',
        visual: '<div class="tut-grid tut-grid-3"><div class="tut-cell"></div><div class="tut-cell selected">✓</div><div class="tut-cell"></div><div class="tut-cell selected">✓</div><div class="tut-cell"></div><div class="tut-cell selected">✓</div></div>'
      }
    ],
    practice: {
      prompt: 'საცდელი ცდა: დააჭირე მწვანედ განათებულ უჯრას',
      type: 'grid',
      cells: [false, true, false, false],
      target: 1
    }
  },
  attention: {
    steps: [
      {
        title: 'ყურადღება ცენტრალურ ისარზე',
        desc: 'ეკრანზე გამოჩნდება 5 ისარი. შენი ამოცანაა უპასუხო მხოლოდ ცენტრალური ისრის მიმართულებას!',
        visual: '<div class="tut-arrows"><span>→</span><span>→</span><strong class="tut-target">←</strong><span>→</span><span>→</span></div>'
      },
      {
        title: 'უგულებელყავი გვერდითი ისრები',
        desc: 'გვერდითი ისრები ყურადღების გადასატანადაა. დააჭირე ღილაკს, რომელსაც ცენტრალური ისარი უთითებს.',
        visual: '<div class="tut-arrow-keys"><button class="btn btn-secondary">←</button><button class="btn btn-secondary">→</button></div>'
      }
    ],
    practice: {
      prompt: 'სად უთითებს ცენტრალური ისარი? → → [ ← ] → →',
      options: ['მარჯვნივ (→)', 'მარცხნივ (←)'],
      correctIndex: 1
    }
  },
  speed: {
    steps: [
      {
        title: 'მოემზადე სიგნალისთვის',
        desc: 'ეკრანი იქნება ნაცრისფერი ან წითელი. არ იჩქარო და დაელოდე მწვანე ფერს.',
        visual: '<div class="tut-box tut-box-wait">მოემზადე...</div>'
      },
      {
        title: 'დააჭირე რაც შეიძლება სწრაფად',
        desc: 'როგორც კი ეკრანი გამწვანდება, დააჭირე ეკრანს მყისიერად!',
        visual: '<div class="tut-box tut-box-go">დააჭირე!</div>'
      }
    ],
    practice: {
      prompt: 'დააჭირე მწვანე ღილაკს როგორც კი დაინახავ:',
      options: ['დააჭირე ახლავე! ⚡'],
      correctIndex: 0
    }
  },
  logic: {
    steps: [
      {
        title: 'აღმოაჩინე კანონზომიერება',
        desc: 'მატრიცაში ფიგურები იცვლება წესის მიხედვით (ზომა, ფერი, ფორმა).',
        visual: '<div class="tut-row"><span>▲</span><span>▲▲</span><span>▲▲▲</span></div>'
      },
      {
        title: 'აირჩიე გამოტოვებული ელემენტი',
        desc: 'რომელი ფიგურა ავსებს ლოგიკურ ჯაჭვს?',
        visual: '<div class="tut-row"><span>1</span><span>2</span><span>3</span><span class="tut-target">?</span></div>'
      }
    ],
    practice: {
      prompt: 'რა მოდის შემდეგ: ●, ●●, ●●●, ...?',
      options: ['●●', '●●●●', '■■'],
      correctIndex: 1
    }
  },
  spatial: {
    steps: [
      {
        title: 'დაატრიალე ფიგურა გონებაში',
        desc: 'ორი ფიგურიდან ერთ-ერთი უბრალოდ შემოტრიალებულია, მეორე კი სარკისებრი ანარეკლია.',
        visual: '<div class="tut-row"><span class="tut-rot-0">L</span><span class="tut-rot-90">⅃</span></div>'
      },
      {
        title: 'შეამოწმე ემთხვევა თუ არა',
        desc: 'უპასუხე: არის თუ არა მეორე ფიგურა პირველის ზუსტი როტაცია.',
        visual: '<div class="tut-row"><button class="btn btn-secondary">ემთხვევა</button><button class="btn btn-secondary">განსხვავდება</button></div>'
      }
    ],
    practice: {
      prompt: 'F და ᖵ — ემთხვევა თუ სარკისებურია?',
      options: ['ემთხვევა (როტაცია)', 'სარკისებურია (განსხვავდება)'],
      correctIndex: 1
    }
  },
  flexibility: {
    steps: [
      {
        title: 'ფერის და სიტყვის კონფლიქტი',
        desc: 'ეკრანზე წერია სიტყვა, მაგრამ სხვა ფერით (მაგ. სიტყვა „წითელი“ ლურჯი ფერით).',
        visual: '<div class="tut-stroop" style="color: #3b82f6; font-size: 26px; font-weight: bold;">წითელი</div>'
      },
      {
        title: 'დაასახელე შრიფტის ფერი',
        desc: 'არ წაიკითხო სიტყვა! უპასუხე რა ფერით არის დაწერილი ტექსტი.',
        visual: '<div class="tut-arrow-keys"><button class="btn btn-secondary">წითელი</button><button class="btn btn-secondary" style="border-color:#3b82f6;">ლურჯი ✓</button></div>'
      }
    ],
    practice: {
      prompt: 'რა ფერითაა დაწერილი სიტყვა: <span style="color:#10b981;font-weight:bold;">ყვითელი</span>?',
      options: ['ყვითელი', 'მწვანე'],
      correctIndex: 1
    }
  },
  math: {
    steps: [
      {
        title: 'სწრაფი გამოთვლა',
        desc: 'ეკრანზე ჩნდება არითმეტიკული გამოსახულება.',
        visual: '<div class="tut-math">14 + 17 = ?</div>'
      },
      {
        title: 'აირჩიე სწორი პასუხი',
        desc: 'გამოთვალე გონებაში რაც შეიძლება სწრაფად და ზუსტად.',
        visual: '<div class="tut-arrow-keys"><button class="btn btn-secondary">31 ✓</button><button class="btn btn-secondary">29</button></div>'
      }
    ],
    practice: {
      prompt: 'რას უდრის: 15 + 18?',
      options: ['32', '33', '35'],
      correctIndex: 1
    }
  },
  nback: {
    steps: [
      {
        title: 'N ნაბიჯით უკან დამახსოვრება',
        desc: '1-Back ნიშნავს: ემთხვევა თუ არა წინა ნაბიჯის პოზიციას/ხმას. 2-Back — 2 ნაბიჯით წინას.',
        visual: '<div class="tut-row"><span>A</span><span>→</span><span>B</span><span>→</span><span class="tut-target">A</span> (2-Back ემთხვევა!)</div>'
      },
      {
        title: 'დააჭირე მხოლოდ დამთხვევისას',
        desc: 'თუ მიმდინარე ელემენტი ემთხვევა N ნაბიჯით წინას — დააჭირე „ემთხვევა“ ღილაკს.',
        visual: '<button class="btn btn-primary">ემთხვევა!</button>'
      }
    ],
    practice: {
      prompt: 'მიმდევრობა: [7] → [3] → [7]. ემთხვევა თუ არა მიმდინარე ციფრი (7) 2 ნაბიჯით წინას?',
      options: ['კი, ემთხვევა (2-Back)', 'არა, განსხვავდება'],
      correctIndex: 0
    }
  },
  divided: {
    steps: [
      {
        title: 'ორმაგი დავალება',
        desc: 'ერთდროულად უნდა აკონტროლო ზედა და ქვედა დავალება.',
        visual: '<div class="tut-col"><div class="tut-box">დავალება 1: ფერი</div><div class="tut-box">დავალება 2: ფორმა</div></div>'
      },
      {
        title: 'გადაანაწილე ყურადღება',
        desc: 'ნუ ჩაიციკლები მხოლოდ ერთზე — ორივე დავალება თანაბრად მნიშვნელოვანია.',
        visual: '<div class="tut-row"><span>50%</span> ⚖️ <span>50%</span></div>'
      }
    ],
    practice: {
      prompt: 'თუ ზედა ამოცანა გთხოვს ლუწ რიცხვს, ქვედა კი წითელ ფერს, რომელ წყვილს აირჩევ?',
      options: ['კენტი + ლურჯი', 'ლუწი + წითელი'],
      correctIndex: 1
    }
  },
  language: {
    steps: [
      {
        title: 'არეული ასოები',
        desc: 'ეკრანზე გამოჩნდება არეული ასოები, რომლებიც ქართულ სიტყვას ქმნიან.',
        visual: '<div class="tut-row"><span>მ</span><span>ზ</span><span>ე</span></div>'
      },
      {
        title: 'ააწყვე სწორი სიტყვა',
        desc: 'დაალაგე ასოები სწორი თანმიმდევრობით.',
        visual: '<div class="tut-row"><strong>მ</strong> <strong>ზ</strong> <strong>ე</strong></div>'
      }
    ],
    practice: {
      prompt: 'რა სიტყვა იკითხება ასოებიდან: [ვ], [ა], [შ], [ლ], [ი]?',
      options: ['მსხალი', 'ვაშლი', 'ალუბალი'],
      correctIndex: 1
    }
  },
  visual_search: {
    steps: [
      {
        title: 'იპოვე სამიზნე ობიექტი',
        desc: 'მრავალ ფიგურას შორის უნდა იპოვო უნიკალური სამიზნე (მაგ. T მრავალ L-ს შორის).',
        visual: '<div class="tut-row"><span>L</span><span>L</span><strong class="tut-target">T</strong><span>L</span></div>'
      },
      {
        title: 'მოძებნე სწრაფად',
        desc: 'დაასკანირე ეკრანი მზერით და დააჭირე სამიზნეს.',
        visual: '<button class="btn btn-secondary">იპოვე T</button>'
      }
    ],
    practice: {
      prompt: 'იპოვე განსხვავებული სიმბოლო: O, O, O, C, O',
      options: ['O', 'C'],
      correctIndex: 1
    }
  },
  memory_faces: {
    steps: [
      {
        title: 'სახისა და სახელის დაკავშირება',
        desc: 'დაიმახსოვრე ვის რა სახელი ჰქვია.',
        visual: '<div class="tut-col"><span>👤</span><strong>ნიკო</strong></div>'
      },
      {
        title: 'გახსენება',
        desc: 'როცა სახეს დაინახავ, აირჩიე მისი სწორი სახელი.',
        visual: '<div class="tut-arrow-keys"><button class="btn btn-secondary">გიორგი</button><button class="btn btn-secondary">ნიკო ✓</button></div>'
      }
    ],
    practice: {
      prompt: 'თუ პირველ ეტაპზე გაგეცნო „ანა“, ვინ არის ის?',
      options: ['ანა', 'მარიამი'],
      correctIndex: 0
    }
  },
  inhibition: {
    steps: [
      {
        title: 'Go / No-Go რეაქცია',
        desc: 'მწვანე წრეზე — დააჭირე სწრაფად (Go). წითელ წრეზე — გაჩერდი, არ დააჭირო (No-Go)!',
        visual: '<div class="tut-row"><span style="color:#10b981;">🟢 დააჭირე</span> <span style="color:#ef4444;">🔴 გაჩერდი!</span></div>'
      },
      {
        title: 'აკონტროლე იმპულსი',
        desc: 'წითელი წრე იშვიათად ჩნდება. არ მისცე თავს უფლება ინერციით დააჭირო.',
        visual: '<div class="tut-box" style="border-color:#ef4444;">🛑 მოთმინება</div>'
      }
    ],
    practice: {
      prompt: 'ეკრანზე გამოჩნდა 🔴 წითელი ნიშანი. რას აკეთებ?',
      options: ['ვაჭერ სწრაფად', 'არ ვაჭერ (ვაჩერებ იმპულსს)'],
      correctIndex: 1
    }
  },
  spatial_path: {
    steps: [
      {
        title: 'თვალი ადევნე მარშრუტს',
        desc: 'ბადეზე ნაბიჯ-ნაბიჯ განათდება გზა.',
        visual: '<div class="tut-grid tut-grid-3"><div class="tut-cell lit">1</div><div class="tut-cell lit">2</div><div class="tut-cell lit">3</div></div>'
      },
      {
        title: 'გაიმეორე ზუსტი თანმიმდევრობით',
        desc: 'დააჭირე უჯრებს ზუსტად იმ რიგით, როგორც აინთო.',
        visual: '<div class="tut-row"><span>1 ➔ 2 ➔ 3</span></div>'
      }
    ],
    practice: {
      prompt: 'თუ მარშრუტი იყო [ზემოთ] ➔ [მარჯვნივ], რომელია პირველი ნაბიჯი?',
      options: ['ზემოთ', 'მარჯვნივ'],
      correctIndex: 0
    }
  },
  estimation: {
    steps: [
      {
        title: 'წერტილების რაოდენობის შეფასება',
        desc: 'ეკრანზე წამით გამოჩნდება წერტილების გროვა. დათვლას ვერ მოასწრებ — შეაფასე თვალით!',
        visual: '<div class="tut-row"><span>•••</span><span>•••••</span></div>'
      },
      {
        title: 'აირჩიე მიახლოებითი რიცხვი',
        desc: 'აირჩიე ვარიანტებიდან ყველაზე ახლო რიცხვი.',
        visual: '<div class="tut-arrow-keys"><button class="btn btn-secondary">8</button><button class="btn btn-secondary">25</button></div>'
      }
    ],
    practice: {
      prompt: 'თუ ეკრანზე დაახლოებით 15 წერტილი იყო, რომელი პასუხია სწორი?',
      options: ['5', '14', '40'],
      correctIndex: 1
    }
  },
  word_chains: {
    steps: [
      {
        title: 'სიტყვათა ჯაჭვი',
        desc: 'იპოვე სიტყვა, რომელიც ლოგიკურად უკავშირდება მოცემულ ორ სიტყვას.',
        visual: '<div class="tut-row"><span>ზღვა</span> ➔ <span>?</span> ➔ <span>თევზი</span></div>'
      },
      {
        title: 'ასოციაციური კავშირი',
        desc: 'დააკავშირე მნიშვნელობით ან გავრცელებული შესიტყვებით.',
        visual: '<div class="tut-box">წყალი ✓</div>'
      }
    ],
    practice: {
      prompt: 'რა აკავშირებს: „მზე“ და „სანაპირო“?',
      options: ['თოვლი', 'ზაფხული', 'წიგნი'],
      correctIndex: 1
    }
  },
  color_flow: {
    steps: [
      {
        title: 'წესის უეცარი ცვლა',
        desc: 'ეკრანის ზედა ნაწილში ინდიკატორი გეუბნება წესს: „ფერი“ თუ „ფორმა“.',
        visual: '<div class="tut-box">წესი: ფერი</div>'
      },
      {
        title: 'მყისიერი გადართვა',
        desc: 'როცა წესი შეიცვლება, დაუყოვნებლივ გადაერთე ახალ პრინციპზე.',
        visual: '<div class="tut-box" style="border-color:#a855f7;">წესი: ფორმა!</div>'
      }
    ],
    practice: {
      prompt: 'თუ აქტიური წესია „ფორმა“, რას აქცევ ყურადღებას?',
      options: ['არის თუ არა წითელი', 'არის თუ არა წრე/კვადრატი'],
      correctIndex: 1
    }
  },
  rhythm_tempo: {
    steps: [
      {
        title: 'შეინარჩუნე ტემპი',
        desc: 'მოუსმინე მეტრონომის რიტმულ დარტყმებს და აჰყევი თითის დაჭერით.',
        visual: '<div class="tut-row"><span>♪</span><span>♪</span><span>♪</span></div>'
      },
      {
        title: 'გააგრძელე სიჩუმეშიც',
        desc: 'როცა ხმა გაჩერდება, გააგრძელე იგივე ტემპით დაჭერა შინაგანი შეგრძნებით.',
        visual: '<div class="tut-box">დარტყმა ზუსტ ინტერვალში</div>'
      }
    ],
    practice: {
      prompt: 'როგორ უნდა აჰყვე რიტმს?',
      options: ['რაც შეიძლება სწრაფად', 'მუდმივი თანაბარი ინტერვალით'],
      correctIndex: 1
    }
  },
  spatial_folding: {
    steps: [
      {
        title: 'ქაღალდის კეცვა და გახვრეტა',
        desc: 'წარმოიდგინე ქაღალდი, რომელიც იკეცება და ერთ ადგილას ნახვრეტი კეთდება.',
        visual: '<div class="tut-row"><div class="tut-box">კეცვა ➔ 🕳️</div></div>'
      },
      {
        title: 'გაშლა გონებაში',
        desc: 'სად აღმოჩნდება ნახვრეტები ქაღალდის სრულად გაშლის შემდეგ?',
        visual: '<div class="tut-grid tut-grid-2"><div class="tut-cell">🕳️</div><div class="tut-cell">🕳️</div></div>'
      }
    ],
    practice: {
      prompt: 'შუაზე გაკეცილ ფურცელზე 1 ნახვრეტის გაკეთების შემდეგ, გაშლისას რამდენი ნახვრეტი იქნება?',
      options: ['1', '2', '4'],
      correctIndex: 1
    }
  },
  prioritizer: {
    steps: [
      {
        title: 'დრო იწურება!',
        desc: 'ეკრანზე რამდენიმე დავალებაა, თითოეულს თავისი ტაიმერი და ქულა აქვს.',
        visual: '<div class="tut-row"><span class="tut-tag" style="background:#ef4444;">1წმ დარჩა!</span> <span class="tut-tag">5წმ</span></div>'
      },
      {
        title: 'გადაწყვიტე პრიორიტეტი',
        desc: 'პირველ რიგში შეასრულე ის, რისი დროც ყველაზე მეტად იწურება.',
        visual: '<button class="btn btn-primary">გადაუდებელი დავალება</button>'
      }
    ],
    practice: {
      prompt: 'რომელ დავალებას მიანიჭებ უპირატესობას?',
      options: ['რომელსაც 2 წამი დარჩა', 'რომელსაც 10 წამი დარჩა'],
      correctIndex: 0
    }
  },
  tower: {
    steps: [
      {
        title: 'მიზანი: მიაღწიე სამიზნე კოშკს',
        desc: 'ზემოთ ნაჩვენებია სამიზნე კონფიგურაცია. გადააწყვე ბურთები საწყისიდან სამიზნემდე.',
        visual: '<div class="tut-row"><span>საწყისი 🔴🟢</span> ➔ <span>მიზანი 🟢🔴</span></div>'
      },
      {
        title: 'წესები: ტევადობა და 1 ბურთი ერთდროულად',
        desc: 'სამ თითს განსხვავებული ტევადობა აქვს (3, 2, 1 ბურთი). გადაადგილება ხდება მინიმალურ სვლებში.',
        visual: '<div class="tut-row"><span>სვეტი 1 (max 3)</span> | <span>სვეტი 2 (max 2)</span></div>'
      }
    ],
    practice: {
      prompt: 'თუ სვეტს 2 ბურთის ტევადობა აქვს და უკვე 2 დევს, შეიძლება მესამის დადება?',
      options: ['არა, ადგილი აღარ არის', 'კი, შეიძლება'],
      correctIndex: 0
    }
  },
  raven: {
    steps: [
      {
        title: '3x3 პროგრესული მატრიცა',
        desc: 'ფიგურები იცვლება როგორც ჰორიზონტალურად, ისე ვერტიკალურად მკაცრი ლოგიკით.',
        visual: '<div class="tut-grid tut-grid-3"><div class="tut-cell">○</div><div class="tut-cell">◐</div><div class="tut-cell">●</div></div>'
      },
      {
        title: 'ამოიცანი გამოტოვებული კვადრატი',
        desc: 'ქვედა მარჯვენა უჯრა ცარიელია. აირჩიე ვარიანტებიდან ერთადერთი სწორი ფიგურა.',
        visual: '<div class="tut-row"><button class="btn btn-secondary">A</button><button class="btn btn-secondary">B ✓</button></div>'
      }
    ],
    practice: {
      prompt: 'თუ მწკრივშია: [1 ხაზი] ➔ [2 ხაზი] ➔ [?], რა უნდა იყოს ბოლოს?',
      options: ['1 ხაზი', '3 ხაზი'],
      correctIndex: 1
    }
  },
  mot: {
    steps: [
      {
        title: 'დააკვირდი განათებულ ბურთებს',
        desc: 'დასაწყისში რამდენიმე ბურთი აინთება მწვანედ — ესენი შენი სამიზნეებია.',
        visual: '<div class="tut-row"><span style="color:#10b981;font-size:24px;">● ●</span> <span style="font-size:24px;">● ● ●</span></div>'
      },
      {
        title: 'ადევნე თვალი მოძრაობისას',
        desc: 'ყველა ბურთი ერთნაირი გახდება და დაიწყებს მოძრაობას. როცა გაჩერდებიან, მონიშნე სამიზნეები.',
        visual: '<div class="tut-box">არ მოაცილო თვალი! 👀</div>'
      }
    ],
    practice: {
      prompt: 'როდის უნდა მონიშნო სამიზნე ბურთები?',
      options: ['მოძრაობის დროს', 'როცა მოძრაობა დასრულდება და გაჩერდებიან'],
      correctIndex: 1
    }
  },
  codebreaker: {
    steps: [
      {
        title: 'საიდუმლო ფერთა კოდი',
        desc: 'შენი ამოცანაა გამოიცნო ფარული კოდი მინიმალურ ცდებში.',
        visual: '<div class="tut-row"><span style="color:#ef4444;">●</span><span style="color:#3b82f6;">●</span><span style="color:#10b981;">●</span><span style="color:#f59e0b;">●</span></div>'
      },
      {
        title: 'წაიკითხე მინიშნებები',
        desc: '🟢 მწვანე: სწორი ფერი სწორ ადგილას. ⚪ თეთრი: სწორი ფერი, მაგრამ სხვა ადგილას.',
        visual: '<div class="tut-row"><span>🟢 სწორი პოზიცია</span> | <span>⚪ არასწორი პოზიცია</span></div>'
      }
    ],
    practice: {
      prompt: 'რას ნიშნავს 🟢 მწვანე მინიშნება?',
      options: ['ფერიც სწორია და ადგილიც', 'ეს ფერი კოდში საერთოდ არ არის'],
      correctIndex: 0
    }
  },
  ospan: {
    steps: [
      {
        title: 'გამოთვალე და დაიმახსოვრე',
        desc: 'ჯერ შეამოწმე განტოლების სისწორე (კი/არა), შემდეგ კი დაიმახსოვრე ეკრანზე გამოჩენილი ასო.',
        visual: '<div class="tut-col"><div>(4 × 2) - 1 = 7 ? [კი]</div><div class="tut-target">ასო: „ქ“</div></div>'
      },
      {
        title: 'გაიხსენე ასოების სერია',
        desc: 'რამდენიმე ტურის შემდეგ, აირჩიე ყველა დამახსოვრებული ასო ზუსტი რიგითობით.',
        visual: '<div class="tut-row"><span>ქ</span> ➔ <span>მ</span> ➔ <span>ლ</span></div>'
      }
    ],
    practice: {
      prompt: 'თუ განტოლების შემდეგ გამოჩნდა ასო „ბ“, რა უნდა ქნა?',
      options: ['დავივიწყო', 'დავიმახსოვრო შემდგომი გახსენებისთვის'],
      correctIndex: 1
    }
  },
  syllogism: {
    steps: [
      {
        title: 'ლოგიკური დებულებები',
        desc: 'წაიკითხე წინადადებები (მაგ. „გიორგი ნინოზე მაღალია. ნინო დათოზე მაღალია.“)',
        visual: '<div class="tut-box">A > B და B > C</div>'
      },
      {
        title: 'გამოიტანე ლოგიკური დასკვნა',
        desc: 'უპასუხე კითხვას: „ვინ არის ყველაზე მაღალი?“ ➔ გიორგი.',
        visual: '<div class="tut-arrow-keys"><button class="btn btn-secondary">გიორგი ✓</button><button class="btn btn-secondary">დათო</button></div>'
      }
    ],
    practice: {
      prompt: 'თუ კატა ძაღლზე სწრაფია, ხოლო ძაღლი კუზე სწრაფია — ვინ არის ყველაზე სწრაფი?',
      options: ['კუ', 'ძაღლი', 'კატა'],
      correctIndex: 2
    }
  },
  set_game: {
    steps: [
      {
        title: 'რა არის სამეული (SET)?',
        desc: '3 ბარათი ქმნის სამეულს, თუ თითოეული ნიშანი (ფორმა, ფერი, რაოდენობა, შევსება) არის ან ყველაში ერთნაირი, ან ყველაში განსხვავებული!',
        visual: '<div class="tut-row"><span>▲</span> <span>▲▲</span> <span>▲▲▲</span> (რაოდენობა განსხვავებული, ფორმა ერთნაირი)</div>'
      },
      {
        title: 'იპოვე 3 შესაბამისი ბარათი',
        desc: 'თუ ორ ბარათზე წითელია და ერთზე ლურჯი — ეს სამეული არ არის! ყველა ერთნაირი ან ყველა განსხვავებული უნდა იყოს.',
        visual: '<div class="tut-box">ყველა ერთნაირი ან ყველა განსხვავებული!</div>'
      }
    ],
    practice: {
      prompt: 'ორი ბარათი წითელია, მესამე კი მწვანე. ქმნიან თუ არა ისინი ვალიდურ ფერთა სამეულს?',
      options: ['კი, ქმნიან', 'არა (უნდა იყოს ან 3-ვე ერთნაირი, ან 3-ვე სხვადასხვა)'],
      correctIndex: 1
    }
  },
  cube_net: {
    steps: [
      {
        title: 'შლილიდან კუბამდე',
        desc: 'წარმოიდგინე როგორ იკეცება 2D შლილი 3D კუბად.',
        visual: '<div class="tut-row"><span>2D შლილი ⊞</span> ➔ <span>3D კუბი 🎲</span></div>'
      },
      {
        title: 'შეამოწმე მეზობელი წახნაგები',
        desc: 'მოპირდაპირე წახნაგები ერთდროულად ვერ გამოჩნდება! აირჩიე კუბი, რომელიც სწორად იკეცება.',
        visual: '<div class="tut-box">მოპირდაპირე წახნაგები ერთად არ ჩანს</div>'
      }
    ],
    practice: {
      prompt: 'შეიძლება თუ არა კუბის ზედა და ქვედა (მოპირდაპირე) წახნაგები ერთად ჩანდეს ერთ ხედში?',
      options: ['კი, შეიძლება', 'არა, შეუძლებელია'],
      correctIndex: 1
    }
  },
  pasat: {
    steps: [
      {
        title: 'ჯაჭვური შეკრება',
        desc: 'ეკრანზე რიგრიგობით ჩნდება ციფრები. შენი მიზანია შეკრიბო მიმდინარე ციფრი წინა ციფრთან!',
        visual: '<div class="tut-row"><span>3</span> ➔ <span>5</span> (პასუხი: 3 + 5 = 8) ➔ <span>2</span> (პასუხი: 5 + 2 = 7)</div>'
      },
      {
        title: 'დაივიწყე ჯამი — დაიმახსოვრე ციფრი!',
        desc: 'არ შეკრიბო მიღებულ ჯამთან! დაიმახსოვრე უშუალოდ ის ციფრი, რომელიც ახლახან გამოჩნდა.',
        visual: '<div class="tut-box">მიმდინარე + წინა ციფრი</div>'
      }
    ],
    practice: {
      prompt: 'პირველი ციფრი იყო 4, ახლა გამოჩნდა 3. რა არის პასუხი?',
      options: ['4', '7', '12'],
      correctIndex: 1
    }
  },
  simon: {
    steps: [
      {
        title: 'მოუსმინე და დააკვირდი',
        desc: 'ფერადი ღილაკები თანმიმდევრობით აინთება და გამოსცემს ბგერებს.',
        visual: '<div class="tut-row"><span style="color:#ef4444;">🔴</span> ➔ <span style="color:#3b82f6;">🔵</span> ➔ <span style="color:#10b981;">🟢</span></div>'
      },
      {
        title: 'გაიმეორე ზუსტი მელოდია',
        desc: 'როცა შენი ჯერი დადგება, დააჭირე ღილაკებს იმავე თანმიმდევრობით.',
        visual: '<div class="tut-box">შენი ჯერია! 🎵</div>'
      }
    ],
    practice: {
      prompt: 'თუ აინთო [წითელი] და შემდეგ [ლურჯი], რომელს აჭერ პირველად?',
      options: ['წითელს', 'ლურჯს'],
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
  if (!profile.seenTutorials) profile.seenTutorials = [];
  if (!profile.seenTutorials.includes(gameId)) {
    profile.seenTutorials.push(gameId);
    await saveProfile(profile);
  }
}

export function openTutorial(gameId, onFinish, allowSkip = true) {
  const modal = document.getElementById('modal-game-tutorial');
  const body = document.getElementById('modal-tutorial-body');
  const closeBtn = document.getElementById('btn-close-game-tutorial');
  if (!modal || !body) {
    if (onFinish) onFinish();
    return;
  }

  const data = TUTORIAL_DATA[gameId] || {
    steps: [
      {
        title: t('games.names.' + gameId) || 'ინსტრუქცია',
        desc: t('games.desc.' + gameId) || 'ყურადღებით მიჰყევი წესებს.',
        visual: ''
      }
    ],
    practice: null
  };

  let currentStep = 0;
  const totalSteps = data.steps.length + (data.practice ? 1 : 0);
  let isPracticeCompleted = false;

  let isClosed = false;
  function closeModal() {
    if (isClosed) return;
    isClosed = true;
    modal.classList.remove('active');
    markTutorialSeen(gameId);
    try {
      if (onFinish) onFinish();
    } catch (err) {
      console.error('Error starting game after tutorial:', err);
    }
  }

  if (closeBtn) closeBtn.onclick = (e) => { if (e) e.preventDefault(); closeModal(); };
  modal.onclick = (e) => {
    if (e.target === modal) closeModal();
  };

  function render() {
    if (currentStep < data.steps.length) {
      // Step view
      const step = data.steps[currentStep];
      body.innerHTML = `
        <div class="tut-header">
          <span class="domain-tag">${t('domains.' + gameId) || gameId}</span>
          <h2 class="tut-title">${step.title}</h2>
          <div class="tut-dots">
            ${Array.from({ length: totalSteps }).map((_, i) => `
              <span class="tut-dot ${i === currentStep ? 'active' : (i < currentStep ? 'done' : '')}"></span>
            `).join('')}
          </div>
        </div>

        <div class="tut-content">
          ${step.visual ? `<div class="tut-visual-card card">${step.visual}</div>` : ''}
          <p class="tut-desc">${step.desc}</p>
        </div>

        <div class="tut-actions">
          ${currentStep > 0 ? `<button type="button" id="btn-tut-prev" class="btn btn-secondary">უკან</button>` : ''}
          ${allowSkip ? `<button type="button" id="btn-tut-skip" class="btn btn-subtle">გამოტოვება</button>` : ''}
          <button type="button" id="btn-tut-next" class="btn btn-primary">${currentStep === totalSteps - 1 ? 'დაწყება' : 'შემდეგი'}</button>
        </div>
      `;

      const prevBtn = body.querySelector('#btn-tut-prev');
      const nextBtn = body.querySelector('#btn-tut-next');
      const skipBtn = body.querySelector('#btn-tut-skip');

      if (prevBtn) prevBtn.onclick = (e) => { if (e) e.preventDefault(); currentStep--; render(); };
      if (skipBtn) skipBtn.onclick = (e) => { if (e) e.preventDefault(); closeModal(); };
      if (nextBtn) nextBtn.onclick = (e) => {
        if (e) e.preventDefault();
        currentStep++;
        if (currentStep >= totalSteps) {
          closeModal();
        } else {
          render();
        }
      };
    } else {
      // Practice trial view
      const prac = data.practice;
      const isGrid = prac.type === 'grid';
      body.innerHTML = `
        <div class="tut-header">
          <span class="domain-tag">სავარჯიშო ცდა</span>
          <h2 class="tut-title">სცადე ერთი ნაბიჯი!</h2>
          <div class="tut-dots">
            ${Array.from({ length: totalSteps }).map((_, i) => `
              <span class="tut-dot ${i === currentStep ? 'active' : 'done'}"></span>
            `).join('')}
          </div>
        </div>

        <div class="tut-content">
          <p class="tut-prompt-text">${prac.prompt}</p>
          <div class="tut-practice-hint" id="tut-prac-hint">${isGrid ? '👇 შეეხე მწვანედ განათებულ უჯრას' : '👇 აირჩიე სწორი პასუხი'}</div>
          <div class="tut-practice-options" id="tut-prac-options"></div>
          <div class="tut-feedback" id="tut-feedback"></div>
          <div class="tut-practice-subhint">💡 ან შეგიძლია პირდაპირ დაიწყო თამაში ქვემოთ</div>
        </div>

        <div class="tut-actions">
          <button type="button" id="btn-tut-prev" class="btn btn-secondary">უკან</button>
          <button type="button" id="btn-tut-start" class="btn btn-primary ${isPracticeCompleted ? 'btn-pulse' : ''}">${isPracticeCompleted ? 'დავიწყოთ! ➔' : 'თამაშის დაწყება ➔'}</button>
        </div>
      `;

      const optContainer = body.querySelector('#tut-prac-options');
      const feedbackEl = body.querySelector('#tut-feedback');
      const hintEl = body.querySelector('#tut-prac-hint');
      const startBtn = body.querySelector('#btn-tut-start');
      const prevBtn = body.querySelector('#btn-tut-prev');

      if (prevBtn) prevBtn.onclick = (e) => { if (e) e.preventDefault(); currentStep--; render(); };
      if (startBtn) startBtn.onclick = (e) => { if (e) e.preventDefault(); closeModal(); };

      if (isGrid && Array.isArray(prac.cells)) {
        const gridWrap = document.createElement('div');
        gridWrap.className = 'tut-practice-grid';

        prac.cells.forEach((_, idx) => {
          const cell = document.createElement('button');
          cell.type = 'button';
          const isTarget = idx === prac.target;
          cell.className = 'tut-cell' + (isTarget ? ' lit' : '');
          cell.setAttribute('aria-label', `უჯრა ${idx + 1}`);
          if (isTarget) {
            cell.innerHTML = '<span class="cell-tap-hint">👆</span>';
          }

          cell.onclick = (e) => {
            if (e) e.preventDefault();
            if (isTarget) {
              cell.classList.remove('lit');
              cell.classList.add('selected');
              cell.textContent = '✓';
              if (hintEl) {
                hintEl.textContent = '✓ სწორია! მზად ხარ თამაშისთვის.';
                hintEl.className = 'tut-practice-hint success';
              }
              feedbackEl.textContent = '✓ ყოჩაღ, წესები ათვისებულია!';
              feedbackEl.className = 'tut-feedback success';
              playCorrect();
              triggerHaptic('success');
              isPracticeCompleted = true;
              if (startBtn) {
                startBtn.textContent = 'დავიწყოთ! ➔';
                startBtn.classList.add('btn-pulse');
              }
            } else {
              cell.classList.add('error');
              feedbackEl.textContent = 'სცადე კიდევ ერთხელ! დააჭირე განათებულ (მწვანე) უჯრას.';
              feedbackEl.className = 'tut-feedback error';
              playWrong();
              triggerHaptic('error');
              setTimeout(() => cell.classList.remove('error'), 450);
            }
          };
          gridWrap.appendChild(cell);
        });
        optContainer.appendChild(gridWrap);
      } else if (prac.options) {
        prac.options.forEach((optText, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn-secondary tut-prac-btn';
          btn.innerHTML = optText;
          btn.onclick = (e) => {
            if (e) e.preventDefault();
            if (idx === prac.correctIndex) {
              btn.classList.add('btn-correct');
              if (hintEl) {
                hintEl.textContent = '✓ სწორია! მზად ხარ თამაშისთვის.';
                hintEl.className = 'tut-practice-hint success';
              }
              feedbackEl.textContent = '✓ ყოჩაღ, სწორია! მზად ხარ თამაშისთვის.';
              feedbackEl.className = 'tut-feedback success';
              playCorrect();
              triggerHaptic('success');
              isPracticeCompleted = true;
              if (startBtn) {
                startBtn.textContent = 'დავიწყოთ! ➔';
                startBtn.classList.add('btn-pulse');
              }
            } else {
              btn.classList.add('btn-wrong');
              feedbackEl.textContent = 'სცადე კიდევ ერთხელ!';
              feedbackEl.className = 'tut-feedback error';
              playWrong();
              triggerHaptic('error');
              setTimeout(() => btn.classList.remove('btn-wrong'), 500);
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
