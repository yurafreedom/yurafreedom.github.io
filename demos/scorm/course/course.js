// Fictional demo course: 4 lessons and a 9-question test.
window.COURSE = {
 "title": "Fire Safety Basics",
 "passScore": 80,
 "lessons": [
  {
   "title": "How Fires Start",
   "goal": "Name what a fire needs and where it is most likely to start at work.",
   "blocks": [
    {
     "heading": "The fire triangle",
     "text": "A fire needs heat, fuel and oxygen at the same time. Take one of them away and it goes out."
    },
    {
     "heading": "Where to look first",
     "points": [
      [
       "Kitchen:",
       "unattended cooking and grease on the hood."
      ],
      [
       "Outlets:",
       "overloaded power strips and damaged cords."
      ],
      [
       "Storage:",
       "boxes stacked close to heaters or lamps."
      ]
     ]
    }
   ]
  },
  {
   "title": "When the Alarm Sounds",
   "goal": "Get everyone out by the nearest safe exit and account for every person.",
   "blocks": [
    {
     "heading": "First two minutes",
     "points": [
      "Leave by the nearest exit that is clear of smoke.",
      "Close doors behind you. Do not lock them.",
      "Use the stairs. Never use an elevator.",
      "Help anyone who needs assistance if it is safe."
     ]
    },
    {
     "heading": "At the assembly point",
     "text": "Take the head count, report anyone missing to the fire service and stay out until they clear the building."
    }
   ]
  },
  {
   "title": "Using an Extinguisher",
   "goal": "Decide when an extinguisher is the right choice and use it safely.",
   "blocks": [
    {
     "heading": "PASS",
     "points": [
      [
       "Pull",
       "the pin."
      ],
      [
       "Aim",
       "at the base of the fire."
      ],
      [
       "Squeeze",
       "the handle."
      ],
      [
       "Sweep",
       "from side to side."
      ]
     ]
    }
   ]
  },
  {
   "title": "Drills and Records",
   "goal": "Run a drill and record it so the next one is better.",
   "blocks": [
    {
     "heading": "After every drill",
     "points": [
      "Write down the date, time and evacuation time.",
      "Note blocked exits and missed rooms.",
      "Agree who fixes what, and by when."
     ]
    }
   ]
  }
 ],
 "test": [
  {
   "ask": "What three things does a fire need?",
   "answers": [
    "Heat, fuel and oxygen",
    "Smoke, wind and fuel",
    "Heat, water and oxygen",
    "Fuel, sparks and smoke"
   ],
   "right": 0,
   "why": "Heat, fuel and oxygen. Remove one and the fire goes out."
  },
  {
   "ask": "Which way do you leave when the alarm sounds?",
   "answers": [
    "By the elevator",
    "By the nearest exit clear of smoke",
    "By the main entrance only",
    "Wait for instructions"
   ],
   "right": 1,
   "why": "Take the nearest exit that is clear of smoke."
  },
  {
   "ask": "What do you do with doors on the way out?",
   "answers": [
    "Lock them",
    "Prop them open",
    "Close them, unlocked",
    "Leave them as they are"
   ],
   "right": 2,
   "why": "A closed door slows smoke and fire."
  },
  {
   "ask": "Where is the head count taken?",
   "answers": [
    "In the corridor",
    "At the assembly point",
    "At reception",
    "In the parking garage"
   ],
   "right": 1,
   "why": "At the assembly point, before anyone leaves."
  },
  {
   "ask": "Who decides that it is safe to go back in?",
   "answers": [
    "The fire service",
    "The first person outside",
    "Any manager",
    "The alarm company"
   ],
   "right": 0,
   "why": "Only the fire service clears the building."
  },
  {
   "ask": "Where do you aim an extinguisher?",
   "answers": [
    "At the smoke",
    "At the top of the flames",
    "At the base of the fire",
    "At the wall"
   ],
   "right": 2,
   "why": "Aim at the base of the fire."
  },
  {
   "ask": "What does the P in PASS stand for?",
   "answers": [
    "Push",
    "Point",
    "Press",
    "Pull"
   ],
   "right": 3,
   "why": "Pull the pin."
  },
  {
   "ask": "What goes into the drill record?",
   "answers": [
    "Only the date",
    "Date, time and evacuation time",
    "Names of visitors",
    "Nothing if it went well"
   ],
   "right": 1,
   "why": "Date, time, evacuation time and what to fix."
  },
  {
   "ask": "When is a power strip a fire risk?",
   "answers": [
    "When it is overloaded",
    "When it is switched off",
    "When it is new",
    "When it is near a window"
   ],
   "right": 0,
   "why": "An overloaded strip overheats."
  }
 ]
};
