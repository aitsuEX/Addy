// Everything the site says about you lives in this file. Edit it, save, done.
// The first six projects are told as short animated films. To add a project: copy one block, paste it, change the words. The first six are stops on the way down, each with its own 3D object
// (src/scene/relics.ts, same order). The rest appear in the list near the end.
// Leave a line out (or empty) and it simply does not appear on the site.

export type Project = {
  id: string            // short name for the web address, lower case, no spaces
  name: string
  tag: string           // small line under the title
  story?: string[]      // four short captions. The animation in relics.ts tells the story, these only name the moment
  about?: string        // what it really is, in a sentence or two: shown at the end of the story
  live?: string         // link to the live demo
  code?: string         // link to the repository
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
    id: 'sanjeevani-setu', name: 'Sanjeevani Setu', tag: 'A prototype for Smart India Hackathon problem 26002',
    story: ['One road in.', 'Then the hill comes down.', 'The map weighs the risk.', 'And finds another way round.'],
    about: 'Turns rain, slope, incidents and history into one risk score that explains itself, and suggests a safer route. For now it runs on sample data.',
    live: 'https://sanjeevnisetu.netlify.app', code: 'https://github.com/aitsuEX/Sanjeevni-Setu',
  },
  {
    id: 'sre-0', name: 'SRE-0', tag: 'Team project, third runner-up at EchoSphere Agora in Delhi',
    story: ['3 am. Something broke.', 'Everything shouts at once.', 'So you just talk. Nothing runs until you say yes.', 'Wrong call? Wind it back.'],
    about: 'A voice assistant for fixing servers. It calls the tools and waits for a human to approve. The rollback is simulated.',
    code: 'https://github.com/aitsuEX/SRE-0',
  },
  {
    id: 'soil-pen', name: 'Soil pen', tag: 'Group semester project',
    story: ['One field.', 'Four different soils.', 'The pen asks each one.', 'And you see what would grow.'],
    about: 'A moisture probe and an ESP32 board take readings around a field, and weighted rules score the crops.',
    code: 'https://github.com/aitsuEX/Adaptive-soil-Intelligence-System',
  },
  {
    id: 'buglens', name: 'BugLens', tag: 'Team project, track winner at CodeApex, VIT Pune',
    story: ['It broke. Nobody saw where.', 'So it asks the old reports.', 'Found it.', 'Now there is a plan.'],
    about: 'Investigates bug reports and separates fact from guess. I built its first investigation planner, connected it to the report flow with tests, and added the health check.',
    code: 'https://github.com/kushalk-hub/BugLens',
  },
  {
    id: 'student-analytics', name: 'Student analytics', tag: 'Solo project with Oracle and OLAP',
    story: ['One mark at a time.', 'Put together, they have sides.', 'Slice it one way.', 'Slice it another. Same marks.'],
    about: 'Student results in an Oracle database, explored with OLAP queries.',
  },
  {
    id: 'dune', name: 'Dune', tag: 'An offline assistant, unfinished',
    story: ['I forget deadlines.', 'So I am building something that doesn’t.', 'It digs them out, one by one.', 'It isn’t finished. Neither is this desert.'],
    about: 'Stays on your own computer, knows your tasks and goals, and says what to do today.',
  },
  { id: 'algorithmlab', name: 'AlgorithmLab', tag: 'Team project, object-oriented programming', about: 'A 3D lab for learning algorithms.', live: 'https://algorithmlab.netlify.app' },
  { id: 'circuit-agent', name: 'Circuit Agent', tag: 'Team project', about: 'Checks a circuit board against its documents. The demo takes about a minute to wake up.', live: 'https://odyssey-mit-alandi-expo.onrender.com' },
  { id: 'campusplus', name: 'CampusPlus', tag: 'Team project, first year', about: 'Finds an empty classroom by comparing room and faculty timetables.' },
  { id: 'sprinkler', name: 'Quadcopter sprinkler', tag: 'Team project, first year', about: 'A quadcopter that carries a sprinkler, made with cardboard and a plastic bottle.' },
]
