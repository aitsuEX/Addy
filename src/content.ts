// Everything the site says about you lives in this file. Edit it, save, done.
// To add a project: copy one block, paste it, change the words. The first six get a guitar string each.
// Leave a line out (or empty) and it simply does not appear on the site.

export type Project = {
  id: string            // short name for the web address, lower case, no spaces
  name: string
  tag: string           // small line above the title
  problem?: string
  part?: string
  how?: string
  hard?: string         // your own words
  change?: string       // your own words
  live?: string         // link to the live demo
  code?: string         // link to the repository
  line?: string         // what the character says when this one is picked
}

export const me = {
  first: 'Aditi',
  last: 'Singare',
  intro: 'Computer science student. I build AI tools, sensor gadgets and maps that explain themselves.',
  github: 'https://github.com/aitsuEX',
  email: '',            // the address you want strangers to see
  resume: '',           // put resume.pdf in the public folder, then write 'resume.pdf' here
}

export const projects: Project[] = [
  {
    id: 'sanjeevani-setu', name: 'Sanjeevani Setu', tag: 'prototype / Smart India Hackathon problem 26002',
    problem: 'Deliveries in North East India get cut off by rain, slopes and incidents.',
    part: 'The frontend and the simulation.',
    how: 'Rain, slope, incidents and history become a risk score that explains itself, then a main or alternate route on the map. It runs on sample data.',
    live: 'https://sanjeevnisetu.netlify.app', code: 'https://github.com/aitsuEX/Sanjeevni-Setu',
    line: 'this one finds another way when the road says no',
  },
  {
    id: 'sre-0', name: 'SRE-0', tag: 'team project / third runner-up, EchoSphere Agora, Delhi',
    problem: 'When a server breaks at 3 am, someone has to read, decide and type, all at once.',
    how: 'You talk to it about the incident. It calls tools, waits for a human to approve, and can walk a change back. The rollback is simulated.',
    code: 'https://github.com/aitsuEX/SRE-0',
    line: 'server’s down? breathe. this one talks u through it',
  },
  {
    id: 'soil-pen', name: 'Soil pen', tag: 'group project / semester build',
    problem: 'One soil reading says very little about a whole field.',
    how: 'A moisture probe and an ESP32 board take readings around the field, average them by location, then score crops with weighted rules.',
    code: 'https://github.com/aitsuEX/Adaptive-soil-Intelligence-System',
    line: 'yes it’s a pen. no it doesn’t write. poke the ground with it',
  },
  {
    id: 'buglens', name: 'BugLens', tag: 'team project / track winner, CodeApex, VIT Pune',
    problem: 'A bug report rarely says where the bug lives.',
    part: 'The first investigation planner, its connection to the report flow with tests, and the health check.',
    how: 'It reads the report, looks at past issues and likely code, runs tests, then writes up what is a fact and what is a guess.',
    code: 'https://github.com/kushalk-hub/BugLens',
    line: 'something broke? c’mon, let’s go find who did it',
  },
  {
    id: 'student-analytics', name: 'Student analytics', tag: 'solo project / Oracle, OLAP',
    problem: 'A mark sheet shows one number at a time.',
    part: 'All of it.',
    how: 'Results sit in an Oracle database and can be sliced from several directions with OLAP queries.',
    line: 'just me and a very stubborn database',
  },
  {
    id: 'dune', name: 'Dune', tag: 'unfinished / offline assistant',
    problem: 'I forget deadlines.',
    part: 'All of it, so far.',
    how: 'An assistant that stays on your own computer, knows your tasks and goals, and says what to do today.',
    line: 'yo buddy dont u think u forgot something? yeah. this one isn’t finished',
  },
  { id: 'algorithmlab', name: 'AlgorithmLab', tag: 'team project / object-oriented programming', how: 'A 3D lab for learning algorithms.', live: 'https://algorithmlab.netlify.app' },
  { id: 'circuit-agent', name: 'Circuit Agent', tag: 'team project', how: 'Checks a circuit board against its documents. The demo takes about a minute to wake up.', live: 'https://odyssey-mit-alandi-expo.onrender.com' },
  { id: 'campusplus', name: 'CampusPlus', tag: 'team project / first year', how: 'Finds an empty classroom by comparing room and faculty timetables.' },
  { id: 'sprinkler', name: 'Quadcopter sprinkler', tag: 'team project / first year', how: 'A quadcopter that carries a sprinkler, made with cardboard and a plastic bottle.' },
]

// What the character says. One is picked at random where there are several.
export const lines = {
  hello: ['yo you made it! c’mon, pick a string'],
  back: ['ok next one. c’mon', 'told u. pick another'],
  drag: ['whoa easy, that’s a black hole', 'ok u found the best part'],
  strum: ['ooh do that again', 'that was almost a song'],
  poke: ['hey! hands off the hair', 'yes hi. hello. the strings are down there'],
  idle: ['yo buddy, u forgot something? the strings!', 'c’mon lets do it first, we’ll talk about rest later'],
  list: ['everything’s in here. no strings attached'],
  hire: ['hire me lol. no but fr'],
  soundOn: ['ok NOW strum'],
  soundOff: ['shh mode. got it'],
}
