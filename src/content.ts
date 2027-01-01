// Everything the site says about you lives in this file. Edit it, save, done.
// The first six projects are told as stories. To add a project: copy one block, paste it, change the words. The first six are stops on the way down, each with its own 3D object
// (src/scene/relics.ts, same order). The rest appear in the list near the end.
// Leave a line out (or empty) and it simply does not appear on the site.

export type Project = {
  id: string            // short name for the web address, lower case, no spaces
  name: string
  tag: string           // small line under the title
  story?: string[]      // four short lines, told one at a time while the 3D object acts them out
  about?: string        // one sentence for the list, for projects that are not one of the first six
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
    story: [
      'In North East India, a delivery is only as sure as the road.',
      'Then it rains. A slope gives way, and the road is gone.',
      'So this map reads rain, slope, incidents and history, and turns them into one risk score that explains itself.',
      'When the main road looks too risky, it draws another way round. For now, on sample data.',
    ],
    live: 'https://sanjeevnisetu.netlify.app', code: 'https://github.com/aitsuEX/Sanjeevni-Setu',
  },
  {
    id: 'sre-0', name: 'SRE-0', tag: 'Team project, third runner-up at EchoSphere Agora in Delhi',
    story: [
      'It is 3 am, and a server just broke.',
      'Someone has to read, decide and type, all at once.',
      'With SRE-0 you talk instead. It calls the tools, then waits for a human to say yes.',
      'And if a change was a mistake, it can walk it back. The rollback is simulated.',
    ],
    code: 'https://github.com/aitsuEX/SRE-0',
  },
  {
    id: 'soil-pen', name: 'Soil pen', tag: 'Group semester project',
    story: [
      'From far away, a field looks the same all over.',
      'The soil disagrees. One reading says very little about the rest.',
      'So the pen goes from spot to spot. A moisture probe and an ESP32 board take a reading at each one.',
      'The readings are averaged by location, and weighted rules score the crops.',
    ],
    code: 'https://github.com/aitsuEX/Adaptive-soil-Intelligence-System',
  },
  {
    id: 'buglens', name: 'BugLens', tag: 'Team project, track winner at CodeApex, VIT Pune',
    story: [
      'A bug report tells you what broke. It rarely says where.',
      'BugLens reads it, then looks through past issues and the code most likely to blame.',
      'It runs tests, and writes up what is a fact and what is a guess.',
      'I made its first investigation planner, connected it to the report flow with tests, and added the health check.',
    ],
    code: 'https://github.com/kushalk-hub/BugLens',
  },
  {
    id: 'student-analytics', name: 'Student analytics', tag: 'Solo project with Oracle and OLAP',
    story: [
      'A mark sheet shows one number at a time.',
      'Put all the results together, and they have more than one side.',
      'I keep them in an Oracle database and slice them with OLAP queries.',
      'Same marks. Cut another way, they answer another question.',
    ],
  },
  {
    id: 'dune', name: 'Dune', tag: 'An offline assistant, unfinished',
    story: [
      'I forget deadlines.',
      'So I started building something that remembers them.',
      'Dune stays on your own computer, knows your tasks and goals, and says what to do today.',
      'It isn’t finished yet. Neither is this desert.',
    ],
  },
  { id: 'algorithmlab', name: 'AlgorithmLab', tag: 'Team project, object-oriented programming', about: 'A 3D lab for learning algorithms.', live: 'https://algorithmlab.netlify.app' },
  { id: 'circuit-agent', name: 'Circuit Agent', tag: 'Team project', about: 'Checks a circuit board against its documents. The demo takes about a minute to wake up.', live: 'https://odyssey-mit-alandi-expo.onrender.com' },
  { id: 'campusplus', name: 'CampusPlus', tag: 'Team project, first year', about: 'Finds an empty classroom by comparing room and faculty timetables.' },
  { id: 'sprinkler', name: 'Quadcopter sprinkler', tag: 'Team project, first year', about: 'A quadcopter that carries a sprinkler, made with cardboard and a plastic bottle.' },
]
