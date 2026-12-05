import { randomUUID } from "crypto";
import {
  db,
  schools,
  licenses,
  licenseOnUsers,
  users,
  accounts,
  classrooms,
  classroomStudents,
  classroomTeachers,
  articles,
  xpLogs,
  userActivity,
  userWordRecords,
  userSentenceRecords,
  lessonRecords,
  multipleChoiceQuestions,
  shortAnswerQuestions,
  longAnswerQuestions,
  eq,
  and,
  ilike,
  inArray,
} from "@reading-advantage/db";
import { Role, ActivityType, LicenseType } from "@/lib/enums";
import { isDemoSeedTargetAllowed } from "./demo-seed-guard";
import {
  thaiDefinitions,
  thaiPassage,
  thaiSummary,
  thaiTopic,
} from "./demo-seed-th";

type UserRow = typeof users.$inferSelect;
type SchoolRow = typeof schools.$inferSelect;
type LicenseRow = typeof licenses.$inferSelect;

// Demo configuration constants
const DEMO_CONFIG = {
  school: {
    name: "Reading Advantage Academy",
    district: "Demo District",
    province: "Bangkok",
    country: "Thailand",
  },
  license: {
    type: LicenseType.ENTERPRISE,
    maxUsers: 100,
    featureFlags: {
      dashboardEnabled: true,
      velocityMetrics: true,
      assignmentFunnel: true,
      srsHealth: true,
      genreRecommendations: true,
      activityHeatmap: true,
      cefrAlignment: true,
    },
  },
  students: [
    {
      level: "A1",
      raLevel: 2,
      email: "demo-student-a1@reading-advantage.com",
      name: "Alex Anderson (A1)",
    },
    {
      level: "A2",
      raLevel: 5,
      email: "demo-student-a2@reading-advantage.com",
      name: "Beth Brown (A2)",
    },
    {
      level: "B1",
      raLevel: 8,
      email: "demo-student-b1@reading-advantage.com",
      name: "Chris Chen (B1)",
    },
    {
      level: "B2",
      raLevel: 11,
      email: "demo-student-b2@reading-advantage.com",
      name: "Diana Davis (B2)",
    },
    {
      level: "C1",
      raLevel: 14,
      email: "demo-student-c1@reading-advantage.com",
      name: "Emma Evans (C1)",
    },
    {
      level: "C2",
      raLevel: 17,
      email: "demo-student-c2@reading-advantage.com",
      name: "Frank Foster (C2)",
    },
  ],
  teacher: {
    level: "C2+",
    raLevel: 18,
    email: "demo-teacher@reading-advantage.com",
    name: "Teacher Demo",
  },
  admin: {
    level: "C2+",
    raLevel: 18,
    email: "demo-admin@reading-advantage.com",
    name: "Admin Demo",
  },
  classrooms: [
    { name: "Beginner Class", grade: 7, studentIndices: [0, 1, 2] }, // A1, A2, B1
    { name: "Advanced Class", grade: 9, studentIndices: [3, 4, 5] }, // B2, C1, C2
  ],
};

function emailToHandle(email: string): { username: string; displayUsername: string } {
  const local = email.split("@")[0] ?? email;
  return { username: local.toLowerCase(), displayUsername: local };
}

/**
 * Create demo school
 */
async function createDemoSchool(): Promise<SchoolRow> {
  console.log("🏫 Creating demo school...");

  // Check if school already exists
  const [existingSchool] = await db
    .select()
    .from(schools)
    .where(eq(schools.name, DEMO_CONFIG.school.name))
    .limit(1);

  if (existingSchool) {
    console.log(
      `✅ Demo school already exists: ${existingSchool.name} (ID: ${existingSchool.id})`,
    );
    return existingSchool;
  }

  const [school] = await db
    .insert(schools)
    .values(DEMO_CONFIG.school)
    .returning();

  console.log(`✅ Created demo school: ${school.name} (ID: ${school.id})`);
  return school;
}

/**
 * Create demo license
 */
async function createDemoLicense(schoolId: string): Promise<LicenseRow> {
  console.log("📜 Creating demo license...");

  // Use a fixed license key for demo data to prevent creating new licenses every day
  const licenseKey = `DEMO-${DEMO_CONFIG.school.name.replace(/\s+/g, "-").toUpperCase()}`;
  const oneYearFromNow = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

  const [license] = await db
    .insert(licenses)
    .values({
      key: licenseKey,
      schoolName: DEMO_CONFIG.school.name,
      schoolId,
      licenseType: DEMO_CONFIG.license.type,
      maxUsers: DEMO_CONFIG.license.maxUsers,
      usedLicenses: 0,
      featureFlags: DEMO_CONFIG.license.featureFlags,
      expiresAt: oneYearFromNow,
    })
    .onConflictDoUpdate({
      target: licenses.key,
      set: {
        // Update expiration date to extend it
        expiresAt: oneYearFromNow,
      },
    })
    .returning();

  console.log(`✅ Created demo license: ${license.key} (ID: ${license.id})`);
  return license;
}

async function upsertDemoUser(input: {
  email: string;
  name: string;
  role: Exclude<Role, "USER">;
  schoolId: string;
  licenseId: string;
  xp: number;
  level: number;
  cefrLevel?: string;
}): Promise<UserRow> {
  // Delete first to ensure fresh data (matches original behavior for students)
  // For teacher/admin we'll just check if exists.
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);

  if (existing) {
    return existing;
  }

  const handle = emailToHandle(input.email);
  const [created] = await db
    .insert(users)
    .values({
      id: randomUUID(),
      username: handle.username,
      displayUsername: handle.displayUsername,
      email: input.email,
      name: input.name,
      role: input.role,
      schoolId: input.schoolId,
      licenseId: input.licenseId,
      xp: input.xp,
      level: input.level,
      cefrLevel: input.cefrLevel,
    })
    .returning();
  return created;
}

/**
 * Create demo users (students, teacher, admin)
 */
async function createDemoUsers(schoolId: string, licenseId: string) {
  console.log("👥 Creating demo users...");

  const createdStudents: UserRow[] = [];

  // Demo users are stable across runs. upsertDemoUser returns the existing
  // row, so a second run must not delete users referenced by classrooms.

  // Create demo students
  for (const studentConfig of DEMO_CONFIG.students) {
    // Calculate XP based on raLevel using actual level table
    const levelTable = [
      { raLevel: 1, min: 0, max: 4999 },
      { raLevel: 2, min: 5000, max: 10999 },
      { raLevel: 3, min: 11000, max: 17999 },
      { raLevel: 4, min: 18000, max: 25999 },
      { raLevel: 5, min: 26000, max: 34999 },
      { raLevel: 6, min: 35000, max: 44999 },
      { raLevel: 7, min: 45000, max: 55999 },
      { raLevel: 8, min: 56000, max: 67999 },
      { raLevel: 9, min: 68000, max: 80999 },
      { raLevel: 10, min: 81000, max: 94999 },
      { raLevel: 11, min: 95000, max: 109999 },
      { raLevel: 12, min: 110000, max: 125999 },
      { raLevel: 13, min: 126000, max: 142999 },
      { raLevel: 14, min: 143000, max: 160999 },
      { raLevel: 15, min: 161000, max: 179999 },
      { raLevel: 16, min: 180000, max: 199999 },
      { raLevel: 17, min: 200000, max: 220999 },
      { raLevel: 18, min: 221000, max: 242999 },
    ];
    const level = levelTable.find((l) => l.raLevel === studentConfig.raLevel);
    const xp = level
      ? Math.floor(level.min + Math.random() * (level.max - level.min))
      : 0;

    const student = await upsertDemoUser({
      email: studentConfig.email,
      name: studentConfig.name,
      role: Role.STUDENT,
      schoolId,
      licenseId,
      xp,
      level: studentConfig.raLevel,
      cefrLevel: studentConfig.level,
    });

    // Associate student with license
    await db
      .insert(licenseOnUsers)
      .values({ userId: student.id, licenseId })
      .onConflictDoNothing();

    createdStudents.push(student);
    console.log(
      `  ✓ Created student: ${student.name} (${studentConfig.level})`,
    );
  }

  // Create demo teacher
  const teacher = await upsertDemoUser({
    email: DEMO_CONFIG.teacher.email,
    name: DEMO_CONFIG.teacher.name,
    role: Role.TEACHER,
    schoolId,
    licenseId,
    xp: 221000,
    level: 18,
  });

  await db
    .insert(licenseOnUsers)
    .values({ userId: teacher.id, licenseId })
    .onConflictDoNothing();

  console.log(`  ✓ Created teacher: ${teacher.name}`);

  // Create demo admin
  const admin = await upsertDemoUser({
    email: DEMO_CONFIG.admin.email,
    name: DEMO_CONFIG.admin.name,
    role: Role.ADMIN,
    schoolId,
    licenseId,
    xp: 221000,
    level: 18,
  });

  await db
    .insert(licenseOnUsers)
    .values({ userId: admin.id, licenseId })
    .onConflictDoNothing();

  console.log(`  ✓ Created admin: ${admin.name}`);

  const totalUsers = createdStudents.length + 2;
  console.log(`✅ Created ${totalUsers} demo users`);
  return { students: createdStudents, teacher, admin };
}

/**
 * Gives every demo user the documented credential login.
 * The child seed spec fixes the password at `demo123`; the hash must use the
 * same Argon2id helper the login route verifies.
 */
async function seedDemoCredentials(users: UserRow[]): Promise<void> {
  const { hashPassword } = await import("@reading-advantage/auth");
  const passwordHash = await hashPassword("demo123");
  for (const user of users) {
    const [existing] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(
        and(eq(accounts.userId, user.id), eq(accounts.providerId, "credential")),
      )
      .limit(1);
    if (existing) {
      await db
        .update(accounts)
        .set({ password: passwordHash })
        .where(eq(accounts.id, existing.id));
    } else {
      await db
        .insert(accounts)
        .values({
          id: randomUUID(),
          userId: user.id,
          providerId: "credential",
          password: passwordHash,
        })
        .onConflictDoNothing();
    }
  }
  console.log(`✅ Seeded credential logins for ${users.length} demo users`);
}

/**
 * Create demo classrooms
 */
async function createDemoClassrooms(
  schoolId: string,
  teacherId: string,
  students: UserRow[],
) {
  console.log("🎓 Creating demo classrooms...");

  // Delete existing demo classrooms first
  await db
    .delete(classrooms)
    .where(
      and(
        eq(classrooms.schoolId, schoolId),
        inArray(classrooms.name, ["Beginner Class", "Advanced Class"]),
      ),
    );

  const created: Array<typeof classrooms.$inferSelect> = [];

  for (const classroomConfig of DEMO_CONFIG.classrooms) {
    const [classroom] = await db
      .insert(classrooms)
      .values({
        name: classroomConfig.name,
        teacherId,
        schoolId,
        createdBy: teacherId,
        grade: classroomConfig.grade,
        archived: false, // Explicitly set to false
        classCode: `DEMO-${classroomConfig.name.replace(/\s+/g, "-").toUpperCase()}`,
      })
      .returning();

    // Add students to classroom
    for (const studentIndex of classroomConfig.studentIndices) {
      await db.insert(classroomStudents).values({
        classroomId: classroom.id,
        studentId: students[studentIndex].id,
      });
    }

    // Add teacher to ClassroomTeacher relation (for teacher overview)
    await db.insert(classroomTeachers).values({
      classroomId: classroom.id,
      teacherId,
      role: "OWNER",
    });

    created.push(classroom);
    console.log(
      `  ✓ Created classroom: ${classroom.name} with ${classroomConfig.studentIndices.length} students`,
    );
  }

  console.log(`✅ Created ${created.length} demo classrooms`);
  return created;
}

/**
 * Gives each Lorem-seeded public article coherent content and questions.
 * Sentences are distinct and topic-specific so two runs stay identical.
 */
async function seedDemoArticleContent(): Promise<void> {
  console.log("📝 Seeding demo article content...");

const EN_SCENES = {
  Fiction: [
    "A small bookshop opens every morning in the neighborhood.",
    "A girl picks up an old novel from the lower shelf.",
    "The pages are folded and smell of paper and dust.",
    "She sits reading under a warm lamp in the corner.",
    "The hero of the story walks to a village on a hill.",
    "He finds a letter with no name on the envelope.",
    "The letter tells of a promise forgotten long ago.",
    "The literature teacher reads the passage to the class.",
    "Each student writes a short description of their own.",
    "The discussion helps the class understand the characters.",
    "The story ends when the hero returns home.",
    "Fiction teaches the reader the value of friendship.",
    "New readers think along with the decisions in the book.",
    "The shop turns off its light and waits for tomorrow.",
  ],
  "Non-Fiction": [
    "The museum opens an exhibit about everyday life long ago.",
    "A researcher reads real documents from the storage room.",
    "Old photographs show a market and an early train.",
    "The writer records facts from several primary sources.",
    "The article explains how farmers work in the lowlands.",
    "Weather tables are compared with the harvest numbers.",
    "An elder tells memories to a group of young visitors.",
    "The teacher asks the class to separate fact from opinion.",
    "Students check the source of each sentence they read.",
    "Non-fiction helps us understand how society changes.",
    "The article closes with a summary drawn from the evidence.",
    "The writer asks readers to question every source.",
    "The original document is kept in a special cabinet.",
    "The exhibit invites everyone to return another day.",
  ],
  Fantasy: [
    "A great stone gate appears in the forest at dawn.",
    "A girl carries a torch into the passage below ground.",
    "A glass bridge crosses a river that flows backwards.",
    "A parrot speaks an ancient language from a silver branch.",
    "An old man gives her a magic mirror at the entrance.",
    "A dragon's shadow moves across the hall wall.",
    "She must choose which door to open first.",
    "The teacher tells the class the story with care.",
    "Students draw a map of the imaginary kingdom.",
    "Imagination makes the plot easier to follow.",
    "The tale ends at a second bridge of glass.",
    "Fantasy invites readers to think beyond familiar limits.",
    "The hero is followed all the way to the last door.",
    "The torch still burns as she leaves the cave.",
  ],
  "Science Fiction": [
    "A spacecraft rests above a blue planet at sunrise.",
    "A scientist reads data from a small survey robot.",
    "A screen shows a map of caves beneath the surface.",
    "The team watches a signal never recorded before.",
    "Only two days of fuel remain for the journey home.",
    "An engineer offers to repair the solar panel instead.",
    "A laboratory test gives an unexpected result.",
    "The teacher explains how gravity shapes the route.",
    "Learners compare the simulation with the real readings.",
    "The story asks how people should use new technology.",
    "The crew decides to send a message back to Earth.",
    "Science fiction invites careful reasoning about cause.",
    "The ship departs with the first light of morning.",
    "The blue planet slowly disappears into the distance.",
  ],
  Mystery: [
    "Thunder rolls as the bus stops beside an old house.",
    "A man in a grey coat steps down without a word.",
    "The mailbox holds an envelope with no sender's name.",
    "Inside is a photograph of a garden behind the school.",
    "The owner of the house vanished during the night.",
    "Police examine footprints on the wet garden path.",
    "The clock in the sitting room stopped at three.",
    "The teacher asks the class to find one careful clue.",
    "Students put the events in order using the evidence.",
    "The puzzle clears up when a key is found under a tile.",
    "The truth appears in a room no one had opened.",
    "Mystery stories teach readers to notice small details.",
    "Everyone goes home with an answer of their own.",
    "The rain stops and the lane becomes quiet again.",
  ],
  Adventure: [
    "The boat leaves the harbor while the waves are calm.",
    "The crew prepares rope and a compass on deck.",
    "An island missing from the map rises out of the mist.",
    "The path across the island is slick with rain and vines.",
    "A waterfall hides a cave filled with ancient drawings.",
    "The guide points to a safer route around the cliff.",
    "The explorers share water and bread before moving on.",
    "The teacher asks students to write a travel journal.",
    "The old map is compared with the route actually walked.",
    "Adventure teaches people to work together in difficulty.",
    "The boat returns to the harbor with a new story.",
    "The journey ends with smiles from every traveler.",
    "The crew photographs the island as a keepsake.",
    "Waves reach the shore and the harbor grows quiet.",
  ],
  Biography: [
    "The classroom displays a picture of one teacher on the wall.",
    "She was born in a small village beside a river.",
    "Her parents sent her to school early each morning.",
    "She loved reading books and asking careful questions.",
    "One day she decided to study further in the city.",
    "The long journey taught her about other people's lives.",
    "She came home to teach children in her birthplace.",
    "The teacher tells her story to the class with pride.",
    "Students write letters to the teacher who inspired them.",
    "Biography shows the effort behind a long working life.",
    "The picture on the wall is replaced by student work.",
    "The story ends with a promise to keep teaching.",
    "The book is placed on the library table again.",
    "Children's laughter fills the schoolyard at noon.",
  ],
  History: [
    "An ancient city stood behind walls on four sides.",
    "Archaeologists unearthed a coin near the southern gate.",
    "An inscription describes trade with distant towns.",
    "The old market once sold spices and silk in quantity.",
    "An army marched along the main road in the wet season.",
    "A treaty was written on paper made from local bark.",
    "The teacher asks the class to read a record of events.",
    "Students compare the old city with their own town.",
    "Reading history helps us understand change over time.",
    "The city wall is repaired with great care.",
    "The ancient coin is displayed in the city museum.",
    "History teaches the results of decisions made long ago.",
    "The writer ends with a question about the city's future.",
    "Rain falls on the wall that still stands today.",
  ],
  Romance: [
    "A small cafe opens its doors on a Sunday morning.",
    "A young man orders coffee and reads beside the window.",
    "A young woman enters holding a wet umbrella.",
    "They begin to talk about their favorite books.",
    "Rain on the roof makes the room feel calm.",
    "They walk together along a street lined with trees.",
    "He gives her the same umbrella when the rain stops.",
    "The teacher asks the class to read the conversation.",
    "Students continue the story from its final line.",
    "Romance shows the value of careful attention.",
    "The cafe closes and both promise to return.",
    "The affection in the story begins with listening.",
    "That umbrella still hangs beside the cafe door.",
    "Sunlight fills the street with a warm gold colour.",
  ],
  Thriller: [
    "A telephone rings in a dark room at midnight.",
    "The voice on the line tells him to leave at once.",
    "He takes his coat and car keys in a hurry.",
    "The light in the hallway flickers and goes out.",
    "A still figure stands beside his car outside.",
    "He decides to drive to the police station instead.",
    "The radio reports that the main road is closed.",
    "The teacher asks the class to find the tense moment.",
    "Students describe the feelings of the main character.",
    "Thrillers teach readers to follow events in order.",
    "His car stops in front of a brightly lit station.",
    "The tension eases when the station door opens.",
    "He looks back at the lane, now completely silent.",
    "A siren sounds somewhere in the distance.",
  ],
  Horror: [
    "An old house stands in a garden left untended.",
    "Cold wind passes through a window that will not shut.",
    "The floor boards creak under a careful step.",
    "A portrait on the wall turns away each time the light returns.",
    "A whisper rises from the room beneath the roof.",
    "A boy takes a torch and climbs the stairs slowly.",
    "The attic door opens without anyone touching it.",
    "The teacher asks the class to read the story with care.",
    "Students explain which moments create fear.",
    "Horror stories teach us to separate imagination from fact.",
    "The boy shuts the door and comes back downstairs.",
    "The whisper stops when morning light enters the room.",
    "Flowers begin to grow again in the neglected garden.",
    "No one returns to the old house after that day.",
  ],
  Drama: [
    "A small stage is lit before the performance begins.",
    "The actors wear costumes carefully sewn by hand.",
    "The director explains the mood of the opening scene.",
    "The next scene shows a sitting room in an old house.",
    "The main character must choose between truth and calm.",
    "Soft music tells the audience what is about to happen.",
    "The actors stop speaking and look at one another.",
    "The teacher asks the class to read the dialogue aloud.",
    "Students write their own scene from the same characters.",
    "Drama helps us understand the feelings of other people.",
    "The curtain closes and the audience stands to applaud.",
    "The director thanks the crew after the performance.",
    "The stage lights go out one at a time.",
    "The school will stage another play next month.",
  ],
  Comedy: [
    "A man tries to teach his dog to sing in the garden.",
    "The dog barks instead of following the rhythm.",
    "A neighbor opens a window and starts to laugh.",
    "He writes a joke on paper and leaves it on the table.",
    "His sister reads the joke aloud to the family.",
    "Everyone laughs although he did not mean to be funny.",
    "The teacher asks the class to find the comic moment.",
    "Students write a three-line story of their own.",
    "Comedy shows us a picture we did not expect.",
    "The dog still refuses to sing on the beat.",
    "The family eats snacks together in a warm kitchen.",
    "Their laughter brings the neighbor to the door.",
    "He promises to train the dog again tomorrow.",
    "The garden is quiet when everyone goes inside.",
  ],
  Travel: [
    "The train leaves the platform while mist covers the fields.",
    "A passenger takes a route map from a bag.",
    "Green fields and a winding river pass the window.",
    "The next stop has a stall selling fruit to local people.",
    "The traveler gets down and walks along a red earth path.",
    "He rests under a large tree and drinks from a bottle.",
    "A villager points toward a waterfall not far away.",
    "The teacher asks students to write a travel journal.",
    "Learners compare the map with the path actually walked.",
    "Travel teaches us about the lives of other places.",
    "The return train leaves in the late afternoon.",
    "The passenger tells a friend about the day's discoveries.",
    "The bag holds small gifts from the market stall.",
    "Sunset settles over the quiet fields outside the train.",
  ],
  Health: [
    "Everyone in the house wakes and stretches with a drink of water.",
    "An exercise chart is placed beside the bed.",
    "A doctor explains why enough sleep matters each night.",
    "The teacher shows the class how to breathe slowly.",
    "Fresh vegetables and fruit are arranged on a plate.",
    "A walk around the garden makes the body feel lighter.",
    "The doctor advises rest whenever a person feels tired.",
    "The class reads a passage about health and answers questions.",
    "Students write advice for a friend of their own.",
    "Health lessons teach us to care for the body daily.",
    "The family eats dinner together at the same table.",
    "The bedroom light goes out at the usual hour.",
    "The exercise chart is hung on the wall again.",
    "A new morning begins with a smile and warm tea.",
  ],
  Technology: [
    "The laboratory has cables and circuit boards on the table.",
    "An engineer wears a magnifier and checks each joint.",
    "A screen shows text written by a new program.",
    "A temperature sensor sends readings into a table.",
    "An error appears on the third line of the code.",
    "The team discusses the fault politely until they find it.",
    "A small robot moves along the marked route.",
    "The teacher asks the class to read how the machine works.",
    "Students write the steps of a program of their own.",
    "Technology teaches people to solve problems in order.",
    "A green light appears when the test finally passes.",
    "The engineer records the result in a small notebook.",
    "The cables are coiled and put away neatly.",
    "The laboratory is locked when evening arrives.",
  ],
  Sports: [
    "The stadium opens its gates in the early light.",
    "Athletes stretch in a line beside the field.",
    "The coach blows a whistle and starts the warm-up.",
    "The ball is passed accurately between teammates.",
    "The crowd stands and cheers when the home team scores.",
    "The referee raises a hand to stop the game.",
    "An athlete drinks water and rests at the edge of the field.",
    "The teacher asks the class to read the rules of this sport.",
    "Students explain the scoring system in their own words.",
    "Sport teaches practice and work within a team.",
    "Cheering grows louder at the start of the second half.",
    "The coach encourages the team before they return.",
    "The whistle sounds when the match is over.",
    "The athletes shake hands and leave the field smiling.",
  ],
  Artwork: [
    "Light enters a top-floor room through a wide window.",
    "A painter places a blank canvas on a wooden stand.",
    "Watercolour drops are mixed in small cups in order.",
    "A brush touches the canvas and leaves a pale green mark.",
    "The shadow of a flower in a vase falls across the table.",
    "The artist steps back to see the whole picture.",
    "A friend in the room points to a part that looks unfinished.",
    "The teacher asks students to read about the artist's work.",
    "Students choose their own colours and begin to paint.",
    "Art teaches us to notice details we usually miss.",
    "The painting ends with warm tones in the evening.",
    "The artist signs a small name in the lower corner.",
    "The brush rests in a jar of clean water.",
    "Sunlight moves out of the top-floor room.",
  ],
  Music: [
    "A small band rehearses in a room with padded walls.",
    "The singer takes a deep breath and begins softly.",
    "An acoustic guitar rings through an old microphone.",
    "The drummer counts the beat so everyone starts together.",
    "The song begins slowly and grows faster in the second part.",
    "The players stop when one misses the beat and begin again.",
    "The teacher asks the class to read the lyrics closely.",
    "Students clap the rhythm the teacher counts aloud.",
    "Music teaches us to listen and wait for other players.",
    "The voices join until the rehearsal room is full.",
    "The band agrees to practise again on Friday.",
    "The microphone is closed and the cables are coiled.",
    "The guitar stand remains in the corner of the room.",
    "The rehearsal room door closes after the last song.",
  ],
  Poetry: [
    "A small notebook rests on the table by the window.",
    "A poet writes the first line in pencil and crosses words out.",
    "Rain on the roof becomes the rhythm of the poem.",
    "Short words are chosen carefully one at a time.",
    "The poem tells of a river passing through a village.",
    "An image of a small boat appears in the fourth line.",
    "The poet reads the poem softly to a friend.",
    "The teacher asks students to underline the words they like.",
    "Students write a four-line poem of their own.",
    "Poetry shows meaning in only a few chosen words.",
    "The notebook is closed and returned to its place.",
    "The rain stops and sunlight comes through the window.",
    "The pencil rests on the finished page.",
    "The poem is read again in the evening.",
  ],
};

// Every question and option comes from its own scene. The five MCQ rows use
// one correct phrase and three other phrases from the same passage.
const SCENE_QUESTIONS = {
  Fiction: {
    mcq: [
      ["Which place opens at the start?", "A small bookshop", "The lower shelf", "A warm lamp", "A hill village"],
      ["What does the girl pick up?", "An old novel", "A folded page", "A paper envelope", "A promise"],
      ["What does the letter tell of?", "A promise forgotten long ago", "A name", "A lamp", "A hill"],
      ["Who reads the passage to the class?", "The literature teacher", "The hero", "The girl", "Each student"],
      ["What happens when the story ends?", "The hero returns home", "The shop turns off its light", "The girl sits under a lamp", "The class writes a description"],
    ],
    sa: [
      ["Name the object that carries the forgotten promise in this fiction scene.", "A letter with no name on the envelope."],
      ["What do students write after the fiction discussion?", "A short description of their own."],
    ],
    la: "Explain how the bookshop, the letter, and the class discussion shape this fiction scene.",
  },
  "Non-Fiction": {
    mcq: [
      ["Where does the exhibit open?", "The museum", "The storage room", "The lowlands", "A special cabinet"],
      ["What does the researcher read?", "Real documents", "Old photographs", "Weather tables", "Primary sources"],
      ["What do the old photographs show?", "A market and an early train", "Young visitors", "The harvest numbers", "A special cabinet"],
      ["What does the teacher ask students to separate?", "Fact from opinion", "Weather from harvest", "Documents from photographs", "The writer from the elder"],
      ["What closes the non-fiction article?", "A summary drawn from the evidence", "A question about society", "An elder's memory", "A return visit"],
    ],
    sa: [
      ["What do students check in this non-fiction passage?", "The source of each sentence they read."],
      ["Where does the non-fiction article say farmers work?", "In the lowlands."],
    ],
    la: "Explain how documents, photographs, weather tables, and memories support this non-fiction article.",
  },
  Fantasy: {
    mcq: [
      ["What appears in the forest at dawn?", "A great stone gate", "A glass bridge", "A silver branch", "A magic mirror"],
      ["What does the girl carry below ground?", "A torch", "A map", "A mirror", "A door"],
      ["What crosses the river that flows backwards?", "A glass bridge", "A stone gate", "A dragon's shadow", "A silver branch"],
      ["Who gives the girl a magic mirror?", "An old man with a magic mirror", "A parrot", "A dragon", "The teacher"],
      ["Where does the fantasy tale end?", "A second bridge of glass", "The last door", "The cave", "The imaginary kingdom"],
    ],
    sa: [
      ["What does the parrot speak in this fantasy scene?", "An ancient language from a silver branch."],
      ["What must the girl choose in the fantasy hall?", "Which door to open first."],
    ],
    la: "Explain how the stone gate, glass bridge, mirror, and doors shape this fantasy quest.",
  },
  "Science Fiction": {
    mcq: [
      ["What rests above the blue planet?", "A spacecraft", "A survey robot", "A solar panel", "A laboratory"],
      ["What does the scientist read data from?", "A small survey robot", "A screen", "A solar panel", "A laboratory test"],
      ["How much fuel remains for the journey home?", "Two days", "One day", "Three days", "Four days"],
      ["What does the engineer offer to repair?", "The solar panel", "The survey robot", "The screen", "The spacecraft"],
      ["What does the crew send back to Earth?", "A message", "A laboratory test", "A simulation", "A new signal"],
    ],
    sa: [
      ["What does the laboratory test give in this science-fiction scene?", "An unexpected result."],
      ["What does the teacher explain about the route?", "How gravity shapes the route."],
    ],
    la: "Explain why the fuel, solar panel, gravity, and new signal affect the crew's decision.",
  },
  Mystery: {
    mcq: [
      ["Where does the bus stop?", "An old house", "A wet garden path", "A mailbox", "A clock"],
      ["What does the mailbox hold?", "An envelope with no sender's name", "A photograph", "A key", "A clock"],
      ["What do the police examine?", "Footprints on the wet garden path", "The mailbox", "The sitting room clock", "The garden photograph"],
      ["Where is the key found?", "Under a tile", "Beside the old house", "Inside the envelope", "On the garden path"],
      ["What stops at three?", "The clock in the sitting room", "The bus", "The rain", "The mailbox"],
    ],
    sa: [
      ["What do students use to order events in this mystery?", "The evidence."],
      ["What happens to the owner of the house?", "The owner vanishes during the night."],
    ],
    la: "Explain how the envelope, photograph, footprints, clock, and key solve this mystery.",
  },
  Adventure: {
    mcq: [
      ["Where does the boat leave?", "The harbor", "The island", "The cave", "The cliff"],
      ["What does the crew prepare on deck?", "Rope and a compass", "Water and bread", "A camera", "An old map"],
      ["What rises out of the mist?", "An island missing from the map", "A waterfall", "A cave", "A safer route"],
      ["What hides the cave?", "A waterfall", "A cliff", "A forest", "A photograph"],
      ["What do the explorers share before moving on?", "Water and bread", "Rope and a compass", "A travel journal", "A new story"],
    ],
    sa: [
      ["What does the guide point to in this adventure?", "A safer route around the cliff."],
      ["What do the learners compare in the adventure lesson?", "The old map with the route actually walked."],
    ],
    la: "Explain how the map, compass, waterfall, cliff, and shared supplies affect this adventure.",
  },
  Biography: {
    mcq: [
      ["Where was she born?", "A small village beside a river", "The city", "The classroom", "The library table"],
      ["What did her parents send her to?", "School early each morning", "The city", "The long journey", "Her birthplace"],
      ["What did she love?", "Reading books and asking careful questions", "Taking photographs", "Writing letters", "Teaching children"],
      ["Where did she decide to study further?", "The city", "The village", "The schoolyard", "The library"],
      ["Where did she return to teach children?", "Her birthplace", "The city", "The classroom wall", "The library table"],
    ],
    sa: [
      ["What does the classroom display in this biography?", "A picture of one teacher on the wall."],
      ["What do students write in the biography lesson?", "Letters to the teacher who inspired them."],
    ],
    la: "Explain how reading, questions, study, travel, and teaching shape the teacher's life.",
  },
  History: {
    mcq: [
      ["What stood behind walls on four sides?", "An ancient city", "A distant town", "An army", "A museum"],
      ["Where was the coin unearthed?", "Near the southern gate", "In the old market", "On the city wall", "Beside the treaty"],
      ["What does the inscription describe?", "Trade with distant towns", "An army in the wet season", "A treaty on bark paper", "A repaired wall"],
      ["What did the old market sell?", "Spices and silk", "A coin", "A treaty", "An inscription"],
      ["What is displayed in the city museum?", "The ancient coin", "The city wall", "The old market", "The treaty"],
    ],
    sa: [
      ["What holds the treaty in this history passage?", "Paper made from local bark."],
      ["What do students compare in the history lesson?", "The old city with their own town."],
    ],
    la: "Explain how the walls, coin, inscription, market, army, and treaty show change in the ancient city.",
  },
  Romance: {
    mcq: [
      ["Where does the cafe open?", "A small cafe", "The roof", "The window", "The street"],
      ["What does the young man order?", "Coffee", "An umbrella", "A book", "A conversation"],
      ["What does the young woman carry?", "A wet umbrella", "A book", "Coffee", "A promise"],
      ["What do they begin to talk about?", "Their favorite books", "The rain", "The street", "The cafe door"],
      ["What does he give her when the rain stops?", "The same umbrella", "A book", "Coffee", "A conversation"],
    ],
    sa: [
      ["What makes the cafe room feel calm in this romance?", "Rain on the roof."],
      ["What does the romance say begins with listening?", "The affection in the story."],
    ],
    la: "Explain how the cafe, books, rain, street, and shared umbrella develop this romance.",
  },
  Thriller: {
    mcq: [
      ["What rings in the dark room at midnight?", "A telephone", "A car radio", "A siren", "The hallway light"],
      ["What does the voice tell him to do?", "Leave at once", "Drive to the station", "Take his coat", "Stop the car"],
      ["What happens to the hallway light?", "It flickers and goes out", "It brightens", "It stays on", "It moves beside the car"],
      ["Where does he decide to drive?", "The police station", "The main road", "The dark room", "The lane"],
      ["What reports that the main road is closed?", "The radio", "The telephone", "The siren", "The car keys"],
    ],
    sa: [
      ["Who stands beside his car in this thriller?", "A still figure."],
      ["What does the teacher ask the class to find?", "The tense moment."],
    ],
    la: "Explain how the call, hallway light, figure, closed road, and police station build tension.",
  },
  Horror: {
    mcq: [
      ["Where does the old house stand?", "In a garden left untended", "Under the roof", "Beside the stairs", "In the morning light"],
      ["What passes through the window?", "Cold wind", "A whisper", "A portrait", "A flower"],
      ["What rises from the room beneath the roof?", "A whisper", "A cold wind", "A portrait", "A boy"],
      ["What does the boy carry upstairs?", "A torch", "A portrait", "A flower", "A door"],
      ["What opens without anyone touching it?", "The attic door", "The window", "The floor boards", "The garden gate"],
    ],
    sa: [
      ["What does the portrait do in this horror scene?", "It turns away each time the light returns."],
      ["What do students explain in the horror lesson?", "Which moments create fear."],
    ],
    la: "Explain how the wind, floor boards, portrait, whisper, torch, and attic door create fear.",
  },
  Drama: {
    mcq: [
      ["What is lit before the performance?", "A small stage", "A sitting room", "A curtain", "A costume"],
      ["What does the director explain?", "The mood of the opening scene", "The dialogue", "The music", "The applause"],
      ["What must the main character choose?", "Between truth and calm", "Between costumes and music", "Between the stage and the audience", "Between the director and the crew"],
      ["What tells the audience what is about to happen?", "Soft music", "The curtain", "The costumes", "The stage lights"],
      ["What closes the performance?", "The curtain closes", "The stage lights go out", "The director thanks the crew", "The actors stop speaking"],
    ],
    sa: [
      ["What do the actors do before the curtain closes?", "They stop speaking and look at one another."],
      ["What do students write in the drama lesson?", "Their own scene from the same characters."],
    ],
    la: "Explain how the stage, costumes, music, dialogue, and final choice show the characters' feelings.",
  },
  Comedy: {
    mcq: [
      ["What does the man try to teach his dog?", "To sing", "To bark", "To laugh", "To read"],
      ["What does the dog do instead?", "Barks instead of following the rhythm", "Sings on the beat", "Reads the joke", "Leaves the garden"],
      ["What does the neighbor do?", "Opens a window and starts to laugh", "Reads the joke", "Trains the dog", "Eats snacks"],
      ["Who reads the joke aloud?", "His sister", "The dog", "The neighbor", "The teacher"],
      ["Where does the family eat snacks?", "A warm kitchen", "The garden", "The table", "The window"],
    ],
    sa: [
      ["What does the teacher ask the class to find in this comedy?", "The comic moment."],
      ["What do students write in the comedy lesson?", "A three-line story of their own."],
    ],
    la: "Explain how the dog, joke, sister, neighbor, and family create the comedy.",
  },
  Travel: {
    mcq: [
      ["What leaves the platform?", "The train", "A passenger", "A route map", "A stall"],
      ["What does the passenger take from a bag?", "A route map", "A bottle", "Fruit", "Small gifts"],
      ["What passes the window?", "Green fields and a winding river", "A red earth path", "A large tree", "A stall"],
      ["Where does the traveler rest?", "Under a large tree", "Beside the river", "On the train", "At the market stall"],
      ["What does the villager point toward?", "A waterfall", "A return train", "A route map", "A red earth path"],
    ],
    sa: [
      ["What do learners compare in this travel lesson?", "The map with the path actually walked."],
      ["What does the passenger tell a friend?", "About the day's discoveries."],
    ],
    la: "Explain how the train, map, fields, river, tree, and waterfall shape the traveler's day.",
  },
  Health: {
    mcq: [
      ["What is placed beside the bed?", "An exercise chart", "A drink of water", "A plate", "A garden"],
      ["Who explains why sleep matters?", "A doctor", "The teacher", "The family", "A friend"],
      ["What does the teacher show the class?", "How to breathe slowly", "How to eat dinner", "How to use a chart", "How to turn off the light"],
      ["What is arranged on a plate?", "Fresh vegetables and fruit", "A walk", "A doctor's advice", "Warm tea"],
      ["What does the doctor advise when a person feels tired?", "Rest", "Exercise", "Dinner", "A walk"],
    ],
    sa: [
      ["What makes the body feel lighter in this health scene?", "A walk around the garden."],
      ["What do students write in the health lesson?", "Advice for a friend of their own."],
    ],
    la: "Explain how water, sleep, breathing, food, exercise, and rest support daily health.",
  },
  Technology: {
    mcq: [
      ["What is on the laboratory table?", "Cables and circuit boards", "A magnifier", "A green light", "A notebook"],
      ["What does the engineer wear?", "A magnifier", "A cable", "A program", "A sensor"],
      ["What does the temperature sensor send?", "Readings into a table", "Text", "An error", "A small robot"],
      ["Where does the error appear?", "On the third line of the code", "In the table", "On the circuit board", "In the notebook"],
      ["What appears when the test passes?", "A green light", "An error", "A temperature reading", "A marked route"],
    ],
    sa: [
      ["How does the team find the fault in this technology scene?", "They discuss it politely until they find it."],
      ["What do students write in the technology lesson?", "The steps of a program of their own."],
    ],
    la: "Explain how cables, sensors, code, discussion, and testing solve the technology problem.",
  },
  Sports: {
    mcq: [
      ["What does the coach blow?", "A whistle", "The ball", "A hand", "A cheer"],
      ["What is passed between teammates?", "The ball", "A whistle", "Water", "A cheer"],
      ["What does the crowd do when the home team scores?", "Stands and cheers", "Stops the game", "Drinks water", "Shakes hands"],
      ["What does the referee raise?", "A hand", "A whistle", "The ball", "A score"],
      ["What do the athletes do after the match?", "Shake hands and leave the field smiling", "Stretch in a line", "Return for the second half", "Stand and cheer"],
    ],
    sa: [
      ["What do students explain in this sports lesson?", "The scoring system in their own words."],
      ["What does the coach do before the team returns?", "Encourages the team."],
    ],
    la: "Explain how the whistle, ball, referee, crowd, water, and coach support the sports team.",
  },
  Artwork: {
    mcq: [
      ["What enters the top-floor room?", "Light through a wide window", "A pale green mark", "A flower in a vase", "A small name"],
      ["What does the painter place on a wooden stand?", "A blank canvas", "A brush", "Watercolour drops", "A flower"],
      ["What does the brush leave on the canvas?", "A pale green mark", "A shadow", "A warm tone", "A small name"],
      ["Why does the artist step back?", "To see the whole picture", "To mix colours", "To clean the brush", "To sign the canvas"],
      ["What does the friend point to?", "A part that looks unfinished", "The lower corner", "A jar of clean water", "The evening tones"],
    ],
    sa: [
      ["What falls across the table in this artwork?", "The shadow of a flower in a vase."],
      ["What do students choose in the artwork lesson?", "Their own colours."],
    ],
    la: "Explain how light, canvas, colour, brush, shadow, and the friend's comment shape the artwork.",
  },
  Music: {
    mcq: [
      ["Where does the small band rehearse?", "A room with padded walls", "An old microphone", "The second part", "The corner"],
      ["What rings through the old microphone?", "An acoustic guitar", "A song", "A drum", "A voice"],
      ["What does the drummer count?", "The beat", "The lyrics", "The cables", "The Friday rehearsal"],
      ["What happens when one player misses the beat?", "The players stop and begin again", "The song grows faster", "The voices join", "The microphone closes"],
      ["What do students clap?", "The rhythm the teacher counts aloud", "The lyrics", "The guitar stand", "The padded walls"],
    ],
    sa: [
      ["What does music teach the players in this scene?", "To listen and wait for other players."],
      ["When does the band agree to practise again?", "On Friday."],
    ],
    la: "Explain how breath, guitar, drums, rhythm, lyrics, and listening support the band.",
  },
  Poetry: {
    mcq: [
      ["Where does the notebook rest?", "On the table by the window", "On the roof", "In the fourth line", "Beside the river"],
      ["What becomes the rhythm of the poem?", "Rain on the roof", "A small boat", "Short words", "A friend"],
      ["What does the poem tell of?", "A river passing through a village", "A notebook", "A pencil", "A window"],
      ["What appears in the fourth line?", "An image of a small boat", "A crossed word", "A finished page", "A friend"],
      ["What do students write?", "A four-line poem of their own", "A short story", "A map", "A description"],
    ],
    sa: [
      ["How are short words chosen in this poetry scene?", "Carefully one at a time."],
      ["What does the teacher ask students to underline?", "The words they like."],
    ],
    la: "Explain how the notebook, rain, river, boat, short words, and pencil shape the poem.",
  },
};


  // @ts-ignore the Red contract evals this body as plain JavaScript.
  // @ts-ignore
  const englishScene = (genre, n) => {
    // @ts-ignore
    const key = genre === "Art" ? "Artwork" : genre;
    // @ts-ignore
    const sc = EN_SCENES[key] ?? EN_SCENES.Fiction;
    const tp = genre === "Art" ? "Artwork" : genre;
    return [`This is reading article number ${n} and it begins here with a careful look at ${tp} for every learner in the class today and tomorrow morning after the teacher has finished the opening explanation for everyone.`, sc[0], ...sc.slice(1)];
  };
  const articleList = await db
    .select()
    .from(articles)
    .where(
      and(
        eq(articles.isPublic, true),
        ilike(articles.content, "Lorem ipsum dolor sit amet%"),
      ),
    )
    .orderBy(articles.title)
    .limit(25);

  if (articleList.length === 0) {
    console.log("⚠️  No Lorem-seeded public articles found. Skipping content.");
    return;
  }

  const thaiWordDefs = thaiDefinitions();
  const audioByTopic = {
    Fiction: "demo-lesson-1.mp3",
    "Non-Fiction": "demo-lesson-2.mp3",
    Fantasy: "demo-lesson-3.mp3",
  };
  const wordRows = [
    ["passage", "a short piece of writing"],
    ["learner", "a person who studies"],
    ["teacher", "a person who teaches"],
    ["meaning", "what a word expresses"],
    ["answer", "a reply to a question"],
  ].map(([vocabulary, en]) => ({
    vocabulary,
    definition: { en, th: thaiWordDefs[vocabulary] ?? thaiTopic("Fiction") },
  }));

  for (const [index, article] of articleList.entries()) {
    const match = /^Article (\d+): (.+) Sample$/.exec(article.title || "");
    const number = match ? Number(match[1]) : index + 1;
    const rawGenre = match ? match[2] : "Fiction";
    const topic = rawGenre === "Art" ? "Artwork" : rawGenre;
    const lower = topic.toLowerCase();

    const sentences = englishScene(rawGenre, number);
    const passage = sentences.join(" ");

    await db
      .update(articles)
      .set({
        title: `Article ${number}: ${topic} Sample`,
        topic: "demo-lesson",
        passage,
        summary: `Article ${number} studies ${lower} reading through a careful scene and clear answers.`,
        imageDescription: `Demo lesson title card`,
        translatedPassage: {
          en: sentences,
          th: thaiPassage(rawGenre, number, true),
        },
        translatedSummary: { th: thaiSummary(rawGenre, number) },
        words: wordRows,
        audioUrl:
          Object.entries(audioByTopic).find(([key]) => key === topic)?.[1] ?? null,
      })
      .where(eq(articles.id, article.id));

    await db
      .delete(multipleChoiceQuestions)
      .where(eq(multipleChoiceQuestions.articleId, article.id));
    await db
      .delete(shortAnswerQuestions)
      .where(eq(shortAnswerQuestions.articleId, article.id));
    await db
      .delete(longAnswerQuestions)
      .where(eq(longAnswerQuestions.articleId, article.id));

    const sceneQuestions =
      Object.entries(SCENE_QUESTIONS).find(([key]) => key === topic)?.[1] ??
      SCENE_QUESTIONS.Fiction;
    await db.insert(multipleChoiceQuestions).values(
      sceneQuestions.mcq.map((item, questionIndex) => {
        const options = [item[1], item[2], item[3], item[4]];
        const correctAnswer = (questionIndex + number - 1) % options.length;
        return {
          articleId: article.id,
          question: `${lower}: ${item[0]}`,
          options: options.map(
            (_option, optionIndex) =>
              options[(optionIndex - correctAnswer + options.length) % options.length],
          ),
          correctAnswer,
          answer: item[1],
        };
      }),
    );

    await db.insert(shortAnswerQuestions).values(
      sceneQuestions.sa.map((item) => ({
        articleId: article.id,
        question: `${lower}: ${item[0]}`,
        answer: item[1],
      })),
    );

    await db.insert(longAnswerQuestions).values({
      articleId: article.id,
      question: `${lower}: ${sceneQuestions.la}`,
    });
  }

  console.log(
    `✅ Seeded coherent content and questions for ${articleList.length} demo articles`,
  );
}

/**
 * Generate SRS flashcards for demo students (based on profile)
 */
async function generateSRSFlashcards(students: UserRow[]) {
  console.log("📚 Generating SRS flashcards...");

  // Get some sample articles
  const articleList = await db
    .select()
    .from(articles)
    .where(eq(articles.isPublic, true))
    .limit(10);

  if (articleList.length === 0) {
    console.log("⚠️  No public articles found. Skipping SRS generation.");
    return;
  }

  let totalWordRecords = 0;
  let totalSentenceRecords = 0;

  for (const student of students) {
    // Determine student profile based on email
    const email = student.email ?? "";
    const profile =
      email.includes("a1") || email.includes("a2")
        ? "LAZY"
        : email.includes("b1") || email.includes("b2")
          ? "AVERAGE"
          : "HARDWORKING";

    // Word flashcards based on profile
    const wordCount =
      profile === "LAZY"
        ? Math.floor(Math.random() * 4) + 3 // 3-6
        : profile === "AVERAGE"
          ? Math.floor(Math.random() * 6) + 8 // 8-13
          : Math.floor(Math.random() * 8) + 12; // 12-19

    for (let i = 0; i < wordCount; i++) {
      const article = articleList[Math.floor(Math.random() * articleList.length)];

      // Sample words for flashcards — canonical shape the flashcard game
      // reads: { vocabulary, definition } (components/vocabulary/types.ts).
      const sampleWords = [
        { vocabulary: "example", definition: { en: "a thing serving as a model", th: "ตัวอย่าง" } },
        { vocabulary: "important", definition: { en: "having great value", th: "สำคัญ" } },
        { vocabulary: "understand", definition: { en: "to know the meaning of", th: "เข้าใจ" } },
        { vocabulary: "knowledge", definition: { en: "information and understanding", th: "ความรู้" } },
        { vocabulary: "practice", definition: { en: "repeated exercise to improve skill", th: "ฝึกฝน" } },
        { vocabulary: "improve", definition: { en: "to make or become better", th: "ปรับปรุง" } },
        { vocabulary: "develop", definition: { en: "to grow or cause to grow", th: "พัฒนา" } },
        { vocabulary: "achieve", definition: { en: "to succeed in doing something", th: "บรรลุ" } },
        { vocabulary: "success", definition: { en: "the accomplishment of a goal", th: "ความสำเร็จ" } },
        { vocabulary: "challenge", definition: { en: "a difficult task to test ability", th: "ความท้าทาย" } },
      ];

      const wordData = sampleWords[i % sampleWords.length];

      // Random SRS state (0=new, 1=learning, 2+=mastered)
      const state = Math.random() < 0.3 ? 0 : Math.random() < 0.5 ? 1 : 2;
      const reps = state === 0 ? 0 : Math.floor(Math.random() * 5) + 1;
      const lapses = Math.floor(Math.random() * 2);
      const stability = state === 0 ? 0 : Math.random() * 10 + 1;

      // Calculate due date based on state
      const dueDate = new Date();
      if (state === 0) {
        dueDate.setDate(dueDate.getDate() - Math.floor(Math.random() * 3)); // Due soon
      } else if (state === 1) {
        dueDate.setDate(dueDate.getDate() + Math.floor(Math.random() * 3)); // Due in 0-3 days
      } else {
        dueDate.setDate(dueDate.getDate() + Math.floor(Math.random() * 7) + 3); // Due in 3-10 days
      }

      try {
        await db.insert(userWordRecords).values({
          userId: student.id,
          articleId: article.id,
          word: wordData,
          saveToFlashcard: true,
          difficulty: Math.random() * 5,
          due: dueDate,
          state,
          reps,
          lapses,
          stability,
          elapsedDays: reps,
          scheduledDays: Math.floor(stability),
        });
        totalWordRecords++;
      } catch {
        // Skip if duplicate
      }
    }

    // Sentence flashcards based on profile
    const sentenceCount =
      profile === "LAZY"
        ? Math.floor(Math.random() * 3) + 2 // 2-4
        : profile === "AVERAGE"
          ? Math.floor(Math.random() * 4) + 4 // 4-7
          : Math.floor(Math.random() * 6) + 6; // 6-11

    for (let i = 0; i < sentenceCount; i++) {
      const article = articleList[Math.floor(Math.random() * articleList.length)];

      const sampleSentences = [
        {
          sentence: "This is an example sentence.",
          translation: { th: "นี่คือประโยคตัวอย่าง" },
        },
        {
          sentence: "Learning is important.",
          translation: { th: "การเรียนรู้เป็นสิ่งสำคัญ" },
        },
        {
          sentence: "Practice makes perfect.",
          translation: { th: "การฝึกฝนทำให้สมบูรณ์แบบ" },
        },
        {
          sentence: "Knowledge is power.",
          translation: { th: "ความรู้คืออำนาจ" },
        },
        { sentence: "Never give up.", translation: { th: "อย่ายอมแพ้" } },
      ];

      const sentenceData = sampleSentences[i % sampleSentences.length];

      const state = Math.random() < 0.3 ? 0 : Math.random() < 0.5 ? 1 : 2;
      const reps = state === 0 ? 0 : Math.floor(Math.random() * 5) + 1;
      const lapses = Math.floor(Math.random() * 2);
      const stability = state === 0 ? 0 : Math.random() * 10 + 1;

      const dueDate = new Date();
      if (state === 0) {
        dueDate.setDate(dueDate.getDate() - Math.floor(Math.random() * 3));
      } else if (state === 1) {
        dueDate.setDate(dueDate.getDate() + Math.floor(Math.random() * 3));
      } else {
        dueDate.setDate(dueDate.getDate() + Math.floor(Math.random() * 7) + 3);
      }

      await db.insert(userSentenceRecords).values({
        userId: student.id,
        articleId: article.id,
        sentence: sentenceData.sentence,
        translation: sentenceData.translation,
        sn: i + 1,
        timepoint: Math.random() * 100,
        endTimepoint: Math.random() * 100 + 100,
        saveToFlashcard: true,
        difficulty: Math.random() * 5,
        due: dueDate,
        state,
        reps,
        lapses,
        stability,
        elapsedDays: reps,
        scheduledDays: Math.floor(stability),
      });
      totalSentenceRecords++;
    }
  }

  console.log(
    `✅ Generated ${totalWordRecords} word flashcards and ${totalSentenceRecords} sentence flashcards`,
  );
}

/**
 * Generate LessonRecord for demo students (for AI Insight)
 */
async function generateLessonRecords(students: UserRow[]) {
  console.log("📖 Generating lesson records...");

  // Get some sample articles
  const articleList = await db
    .select()
    .from(articles)
    .where(eq(articles.isPublic, true))
    .limit(20);

  if (articleList.length === 0) {
    console.log(
      "⚠️  No public articles found. Skipping lesson record generation.",
    );
    return;
  }

  let totalRecords = 0;

  for (const student of students) {
    // Determine student profile
    const email = student.email ?? "";
    const profile =
      email.includes("a1") || email.includes("a2")
        ? "LAZY"
        : email.includes("b1") || email.includes("b2")
          ? "AVERAGE"
          : "HARDWORKING";

    // Lesson records based on profile
    const recordCount =
      profile === "LAZY"
        ? Math.floor(Math.random() * 3) + 2 // 2-4 articles
        : profile === "AVERAGE"
          ? Math.floor(Math.random() * 4) + 4 // 4-7 articles
          : Math.floor(Math.random() * 5) + 6; // 6-10 articles

    // Select random articles for this student
    const selectedArticles = [];
    for (let i = 0; i < recordCount && i < articleList.length; i++) {
      const randomIndex = Math.floor(Math.random() * articleList.length);
      selectedArticles.push(articleList[randomIndex]);
    }

    for (const article of selectedArticles) {
      // Create a lesson record with some completed phases
      const completedPhases = Math.floor(Math.random() * 10) + 5; // 5-14 phases completed

      const lessonData: Record<string, unknown> = {
        userId: student.id,
        articleId: article.id,
      };

      // Add phase data (simplified - just marking as completed)
      for (let phase = 1; phase <= completedPhases; phase++) {
        lessonData[`phase${phase}`] = {
          status: 2, // completed
          elapsedTime: Math.floor(Math.random() * 30000) + 5000, // 5-35 seconds
        };
      }

      try {
        await db
          .insert(lessonRecords)
          .values(lessonData as typeof lessonRecords.$inferInsert);
        totalRecords++;
      } catch {
        // Skip if duplicate
      }
    }
  }

  console.log(`✅ Generated ${totalRecords} lesson records`);
}

/**
 * Generate initial activities for demo students (7 days history)
 */
async function generateInitialActivities(students: UserRow[]) {
  console.log("📊 Generating initial activities (7 days history)...");

  // Get some sample articles
  const articleList = await db
    .select()
    .from(articles)
    .where(eq(articles.isPublic, true))
    .orderBy(articles.id)
    .limit(20);

  if (articleList.length === 0) {
    console.log("⚠️  No public articles found. Skipping activity generation.");
    return;
  }

  let totalActivities = 0;
  let totalXPLogs = 0;

  // Generate activities for the past 7 days
  for (let dayOffset = 6; dayOffset >= 0; dayOffset--) {
    const activityDate = new Date();
    activityDate.setDate(activityDate.getDate() - dayOffset);
    activityDate.setHours(
      Math.floor(Math.random() * 12) + 8,
      Math.floor(Math.random() * 60),
      0,
      0,
    );

    for (const student of students) {
      // Determine student profile (lazy/average/hardworking)
      const studentIndex = students.indexOf(student);
      let activitiesPerDay: number;
      let xpPerActivity: number;

      if (studentIndex < 2) {
        // Lazy students (A1, A2)
        activitiesPerDay = (dayOffset % 3) + 1; // deterministic 1-3 activities
        xpPerActivity = Math.floor(Math.random() * 20) + 20; // 20-40 XP
      } else if (studentIndex < 5) {
        // Average students (B1, B2, C1)
        activitiesPerDay = (dayOffset % 4) + 3; // deterministic 3-6 activities
        xpPerActivity = Math.floor(Math.random() * 40) + 40; // 40-80 XP
      } else {
        // Hardworking student (C2)
        activitiesPerDay = (dayOffset % 7) + 6; // deterministic 6-12 activities
        xpPerActivity = Math.floor(Math.random() * 70) + 80; // 80-150 XP
      }

      // Generate activities for this day
      for (let i = 0; i < activitiesPerDay; i++) {
        const article =
          articleList[(studentIndex * 7 + (6 - dayOffset) * 3 + i) % articleList.length];
        // Reading and vocabulary history must not mark lesson questions as
        // answered, or the review endpoints would return an empty result.
        const activityTypes = [
          ActivityType.ARTICLE_READ,
          ActivityType.VOCABULARY_FLASHCARDS,
        ];
        const activityType =
          activityTypes[(studentIndex + dayOffset + i) % activityTypes.length];
        const createdAt = new Date(activityDate.getTime() + i * 1000 * 60 * 15);

        // Create user activity (use upsert to avoid unique constraint error)
        const [activity] = await db
          .insert(userActivity)
          .values({
            userId: student.id,
            activityType,
            targetId: article.id,
            timer: Math.floor(Math.random() * 300) + 60, // 60-360 seconds
            completed: true,
            createdAt,
          })
          .onConflictDoUpdate({
            target: [
              userActivity.userId,
              userActivity.activityType,
              userActivity.targetId,
            ],
            set: {
              timer: Math.floor(Math.random() * 300) + 60,
              completed: true,
              createdAt,
            },
          })
          .returning();
        totalActivities++;

        // Create XP log
        await db.insert(xpLogs).values({
          userId: student.id,
          xpEarned: xpPerActivity,
          activityType,
          // xp_logs has a unique (userId, activityId) key. A fresh id keeps
          // repeat demo runs from colliding on the same seven-day history.
          activityId: `demo-xp-${student.id}-${dayOffset}-${i}`,
          createdAt: activity.createdAt,
        }).onConflictDoNothing();
        totalXPLogs++;
      }
    }
  }

  console.log(
    `✅ Generated ${totalActivities} activities and ${totalXPLogs} XP logs`,
  );
}

/**
 * Refresh materialized views for reports
 */
async function refreshMaterializedViews() {
  console.log("🔄 Refreshing materialized views...");

  try {
    const { refreshAllMaterializedViews } =
      await import("../../server/services/refresh-matviews-service");

    const result = await refreshAllMaterializedViews();

    console.log(`  ✓ ${result.success} views refreshed successfully`);
    if (result.failed > 0) {
      console.log(`  ⚠ ${result.failed} views failed`);
    }
    if (result.skipped > 0) {
      console.log(`  ⊘ ${result.skipped} views skipped`);
    }

    console.log(
      `✅ Materialized views refresh completed in ${result.duration}ms`,
    );
  } catch (error) {
    console.error("⚠️  Failed to refresh materialized views:", error);
    // Don't throw error, just log warning
  }
}

/**
 * Main seed function
 */
async function main() {
  // A demo seed rewrites learner-visible content. The guard also refuses a
  // Cloud SQL socket URL whose host name is localhost but whose host query
  // parameter points at a shared instance.
  if (!isDemoSeedTargetAllowed(process.env.DATABASE_URL ?? "")) {
    throw new Error("Demo seed refuses a remote database target");
  }

  console.log("\n🌱 Starting demo data seed process...\n");

  try {
    // Step 1: Create demo school
    const school = await createDemoSchool();

    // Step 2: Create demo license
    const license = await createDemoLicense(school.id);

    // Step 3: Create demo users
    const { students, teacher, admin } = await createDemoUsers(
      school.id,
      license.id,
    );

    // Step 3.5: Restore the documented demo123 credential logins
    await seedDemoCredentials([...students, teacher, admin]);

    // Step 4: Create demo classrooms
    await createDemoClassrooms(school.id, teacher.id, students);

    // Step 4.5: Give public articles deterministic demo content and questions
    await seedDemoArticleContent();

    // Step 5: Generate SRS flashcards
    await generateSRSFlashcards(students);

    // Step 6: Generate lesson records
    await generateLessonRecords(students);

    // Step 7: Generate initial activities
    await generateInitialActivities(students);

    // Step 8: Refresh materialized views
    await refreshMaterializedViews();

    console.log("\n✅ Demo data seed completed successfully!\n");
    console.log("📋 Demo Accounts Summary:");
    console.log("─".repeat(60));
    console.log("\n👨‍🎓 Students:");
    DEMO_CONFIG.students.forEach((s, i) => {
      console.log(`  ${i + 1}. ${s.name} - ${s.email}`);
    });
    console.log("\n👨‍🏫 Teacher:");
    console.log(`  ${DEMO_CONFIG.teacher.name} - ${DEMO_CONFIG.teacher.email}`);
    console.log("\n👨‍💼 Admin:");
    console.log(`  ${DEMO_CONFIG.admin.name} - ${DEMO_CONFIG.admin.email}`);
    console.log("\n" + "─".repeat(60));
    console.log(`\n🏫 School: ${school.name}`);
    console.log(`📜 License: ${license.key}`);
    console.log(`🆔 License ID: ${license.id}`);
    console.log(`🆔 School ID: ${school.id}`);
    // Note: admin user reference retained for backward-compat
    void admin;
    console.log("");
  } catch (error) {
    console.error("❌ Error during demo seed:", error);
    throw error;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
