import { prisma } from "../src/lib/prisma";
import { hashPassword, generateOpaqueToken } from "../src/lib/auth";
import { saveSeedTextFile } from "../src/lib/storage";

async function main() {
  console.log("Seeding Aritma database...");

  // Clean existing records in reverse dependency order for idempotent re-seeding
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.learningGoal.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversationParticipant.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.quizAttempt.deleteMany();
  await prisma.quizQuestion.deleteMany();
  await prisma.quiz.deleteMany();
  await prisma.mathWorkspace.deleteMany();
  await prisma.resourceFavorite.deleteMany();
  await prisma.resourceRecent.deleteMany();
  await prisma.resource.deleteMany();
  await prisma.submissionHistory.deleteMany();
  await prisma.assignmentSubmission.deleteMany();
  await prisma.assignment.deleteMany();
  await prisma.announcementComment.deleteMany();
  await prisma.announcementRead.deleteMany();
  await prisma.announcement.deleteMany();
  await prisma.notebookPage.deleteMany();
  await prisma.lessonQuestion.deleteMany();
  await prisma.rescheduleRequest.deleteMany();
  await prisma.attendanceRecord.deleteMany();
  await prisma.calendarEvent.deleteMany();
  await prisma.storedFile.deleteMany();
  await prisma.classEnrollment.deleteMany();
  await prisma.classGroup.deleteMany();
  await prisma.invitation.deleteMany();
  await prisma.session.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.user.deleteMany();

  const teacherPassword = hashPassword("Aritma2026!");
  const studentPassword = hashPassword("Student2026!");

  const teacher = await prisma.user.create({
    data: {
      email: "elena@aritma.edu",
      passwordHash: teacherPassword,
      name: "Dr. Elena Vance",
      role: "TEACHER",
      status: "ACTIVE",
      avatarColor: "#3B4CCA",
      bio: "Mathematics educator specializing in Calculus, Linear Algebra, and Panhellenic / IB HL Mathematics preparation.",
      educationalLevel: "PhD Mathematics",
      subjects: "Calculus, Linear Algebra, Euclidean Geometry, Probability",
      phone: "+30 210 555 0140",
      locale: "en",
      theme: "light",
      timezone: "Europe/Athens",
      notificationPrefs: JSON.stringify({
        emailAssignments: true,
        emailLessons: true,
        emailMessages: true,
        inAppAll: true,
      }),
      lastActiveAt: new Date(),
    },
  });

  const nikos = await prisma.user.create({
    data: {
      email: "nikos@aritma.edu",
      passwordHash: studentPassword,
      name: "Nikos Papadopoulos",
      role: "STUDENT",
      status: "ACTIVE",
      avatarColor: "#2F7D6D",
      bio: "3rd Year Lyceum student preparing for university engineering entrance exams.",
      educationalLevel: "Grade 12 / 3rd Lyceum",
      subjects: "Calculus, Complex Numbers, Analytic Geometry",
      guardianEmail: "parent.papadopoulos@example.com",
      locale: "en",
      theme: "light",
      timezone: "Europe/Athens",
      notificationPrefs: JSON.stringify({
        emailAssignments: true,
        emailLessons: true,
        emailMessages: true,
        inAppAll: true,
      }),
      permissions: JSON.stringify({
        canMessageClass: true,
        canRequestReschedule: true,
        canUseCollabWhiteboard: true,
      }),
      privateNotes: "Strong intuition for limits and derivatives. Encourage more explicit domain justifications in exam proofs.",
      lastActiveAt: new Date(Date.now() - 1000 * 60 * 18),
    },
  });

  const sofia = await prisma.user.create({
    data: {
      email: "sofia@aritma.edu",
      passwordHash: studentPassword,
      name: "Sofia Dimitriou",
      role: "STUDENT",
      status: "ACTIVE",
      avatarColor: "#8C4A6E",
      bio: "IB Mathematics AA Higher Level candidate passionate about pure mathematics.",
      educationalLevel: "IB Diploma Year 2 (AA HL)",
      subjects: "Calculus, Vectors, Differential Equations",
      guardianEmail: "parent.dimitriou@example.com",
      locale: "el",
      theme: "light",
      timezone: "Europe/Athens",
      notificationPrefs: JSON.stringify({
        emailAssignments: true,
        emailLessons: true,
        emailMessages: true,
        inAppAll: true,
      }),
      permissions: JSON.stringify({
        canMessageClass: true,
        canRequestReschedule: true,
        canUseCollabWhiteboard: true,
      }),
      privateNotes: "Consistent precision in algebraic manipulation. Ready for challenge problems on Maclaurin series.",
      lastActiveAt: new Date(Date.now() - 1000 * 60 * 55),
    },
  });

  const alex = await prisma.user.create({
    data: {
      email: "alex@aritma.edu",
      passwordHash: studentPassword,
      name: "Alex Chen",
      role: "STUDENT",
      status: "ACTIVE",
      avatarColor: "#B46A2C",
      bio: "Grade 11 student building foundations in Algebra II, Trigonometry, and Proofs.",
      educationalLevel: "Grade 11 / 2nd Lyceum",
      subjects: "Algebra, Trigonometry, Euclidean Geometry",
      guardianEmail: "parent.chen@example.com",
      locale: "en",
      theme: "light",
      timezone: "Europe/Athens",
      notificationPrefs: JSON.stringify({
        emailAssignments: true,
        emailLessons: true,
        emailMessages: false,
        inAppAll: true,
      }),
      permissions: JSON.stringify({
        canMessageClass: true,
        canRequestReschedule: true,
        canUseCollabWhiteboard: true,
      }),
      privateNotes: "Making steady progress on trigonometric identities. Benefits from visual unit-circle representations.",
      lastActiveAt: new Date(Date.now() - 1000 * 60 * 240),
    },
  });

  // Classes
  const calcClass = await prisma.classGroup.create({
    data: {
      name: "Calculus & Analysis HL",
      code: "MATH-401",
      subject: "Differential & Integral Calculus",
      educationalLevel: "Grade 12 / IB HL",
      description: "Limits, continuity, differentiation theorems, integration techniques, and differential equations.",
      color: "#3B4CCA",
    },
  });

  const algClass = await prisma.classGroup.create({
    data: {
      name: "Algebra & Trigonometry Foundations",
      code: "MATH-204",
      subject: "Algebra & Trigonometry",
      educationalLevel: "Grade 11",
      description: "Polynomial functions, exponential & logarithmic equations, trigonometric identities, and vectors.",
      color: "#2F7D6D",
    },
  });

  const geoClass = await prisma.classGroup.create({
    data: {
      name: "Analytic Geometry Seminar",
      code: "MATH-310",
      subject: "Analytic Geometry & Vectors",
      educationalLevel: "Grade 11-12",
      description: "Conic sections, vector spaces in R2/R3, coordinate transformations, and geometric proofs.",
      color: "#8C4A6E",
    },
  });

  await prisma.classEnrollment.createMany({
    data: [
      { classId: calcClass.id, studentId: nikos.id },
      { classId: calcClass.id, studentId: sofia.id },
      { classId: algClass.id, studentId: alex.id },
      { classId: algClass.id, studentId: nikos.id },
      { classId: geoClass.id, studentId: sofia.id },
      { classId: geoClass.id, studentId: alex.id },
    ],
  });

  // Helper for dates anchored cleanly around current date
  const now = new Date();
  const makeDate = (dayOffset: number, hour: number, minute = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(hour, minute, 0, 0);
    return d;
  };

  // Calendar Events & Lessons
  const lessonPast = await prisma.calendarEvent.create({
    data: {
      title: "Mean Value Theorem & Monotonicity",
      type: "GROUP_LESSON",
      startTime: makeDate(-3, 17, 0),
      endTime: makeDate(-3, 18, 30),
      classId: calcClass.id,
      topic: "Differential Calculus",
      location: "Studio Room A / Online",
      meetingUrl: "https://meet.aritma.edu/calc-401",
      description: "Geometric interpretation of Rolle's Theorem and Lagrange's Mean Value Theorem with exam-style inequalities.",
      objectives: "1. Verify hypotheses of Rolle & MVT.\n2. Prove strict inequalities using auxiliary functions.\n3. Connect sign of f'(x) to monotonicity intervals.",
      sharedNotes: "Always state continuity on the closed interval $[a, b]$ and differentiability on the open interval $(a, b)$ before applying the theorem.\n\nKey identity:\n$$f'(c) = \\frac{f(b) - f(a)}{b - a}, \\quad c \\in (a, b)$$",
      workedExamplesJson: JSON.stringify([
        {
          title: "Proving an exponential inequality",
          problem: "Prove that $e^x > 1 + x$ for all $x > 0$.",
          solution: "Apply MVT to $f(t) = e^t$ on $[0, x]$. There exists $c \\in (0, x)$ such that $\\frac{e^x - 1}{x} = e^c > e^0 = 1$, hence $e^x > 1 + x$.",
        },
        {
          title: "Bounding an arctangent difference",
          problem: "Show that $|\\arctan(b) - \\arctan(a)| \\le |b - a|$ for all $a, b \\in \\mathbb{R}$.",
          solution: "Since $(\\arctan t)' = \\frac{1}{1+t^2} \\le 1$, MVT gives $|\\arctan(b)-\\arctan(a)| = \\frac{|b-a|}{1+c^2} \\le |b-a|$.",
        },
      ]),
      privateTeacherNotes: "Nikos nailed the auxiliary function setup; review edge cases with removable discontinuities next week.",
      summaryPublished: true,
      status: "COMPLETED",
      createdById: teacher.id,
    },
  });

  const lessonToday1 = await prisma.calendarEvent.create({
    data: {
      title: "Integration by Parts & Substitution",
      type: "GROUP_LESSON",
      startTime: makeDate(0, 16, 30),
      endTime: makeDate(0, 18, 0),
      recurrenceRule: "WEEKLY",
      recurrenceUntil: makeDate(42, 18, 0),
      classId: calcClass.id,
      topic: "Integral Calculus",
      location: "Online Interactive Room",
      meetingUrl: "https://meet.aritma.edu/calc-401",
      description: "Mastering LIATE selection, cyclic integration by parts, and definite integral bounds substitution.",
      objectives: "1. Apply $\\int u\\,dv = uv - \\int v\\,du$ cleanly.\n2. Solve cyclic integrals such as $\\int e^x \\cos x\\,dx$.\n3. Transform limits directly during $u$-substitution.",
      sharedNotes: "Remember the LIATE heuristic (Logarithmic, Inverse trig, Algebraic, Trigonometric, Exponential) when choosing $u$.\n\n$$\\int_a^b f(g(x))g'(x)\\,dx = \\int_{g(a)}^{g(b)} f(u)\\,du$$",
      workedExamplesJson: JSON.stringify([
        {
          title: "Logarithmic integral",
          problem: "Evaluate $\\int \\ln(x)\\,dx$.",
          solution: "Set $u = \\ln x$, $dv = dx$. Then $du = \\frac{1}{x}dx$, $v = x$, yielding $x\\ln x - \\int 1\\,dx = x\\ln x - x + C$.",
        },
      ]),
      privateTeacherNotes: "Prepare whiteboard walkthrough for $\\int e^x \\sin(2x)\\,dx$.",
      summaryPublished: true,
      status: "SCHEDULED",
      createdById: teacher.id,
    },
  });

  const lessonToday2 = await prisma.calendarEvent.create({
    data: {
      title: "1-on-1 Coaching: Trigonometric Identities",
      type: "INDIVIDUAL_LESSON",
      startTime: makeDate(0, 18, 30),
      endTime: makeDate(0, 19, 30),
      studentId: alex.id,
      classId: algClass.id,
      topic: "Trigonometry",
      location: "Studio Room B",
      meetingUrl: "https://meet.aritma.edu/alex-1on1",
      description: "Double-angle and half-angle identities with geometric verification on the unit circle.",
      objectives: "1. Derive $\\cos(2\\theta)$ in all three equivalent forms.\n2. Solve trigonometric equations on $[0, 2\\pi]$.",
      sharedNotes: "$$\\cos(2\\theta) = \\cos^2\\theta - \\sin^2\\theta = 2\\cos^2\\theta - 1 = 1 - 2\\sin^2\\theta$$",
      workedExamplesJson: JSON.stringify([]),
      privateTeacherNotes: "Check Alex's comfort with radians vs degrees before introducing inverse trig restrictions.",
      summaryPublished: false,
      status: "SCHEDULED",
      createdById: teacher.id,
    },
  });

  const lessonUpcoming = await prisma.calendarEvent.create({
    data: {
      title: "Conic Sections: Ellipses & Hyperbolas",
      type: "GROUP_LESSON",
      startTime: makeDate(2, 17, 0),
      endTime: makeDate(2, 18, 30),
      recurrenceRule: "WEEKLY",
      recurrenceUntil: makeDate(35, 18, 30),
      classId: geoClass.id,
      topic: "Analytic Geometry",
      location: "Studio Room A",
      meetingUrl: "https://meet.aritma.edu/geo-310",
      description: "Focal properties, eccentricity, asymptotes, and locus derivations in Cartesian coordinates.",
      objectives: "1. Identify foci, vertices, and eccentricity from canonical form.\n2. Complete the square to classify general quadratic curves.",
      sharedNotes: "Canonical ellipse centered at $(h, k)$:\n$$\\frac{(x-h)^2}{a^2} + \\frac{(y-k)^2}{b^2} = 1, \\quad c^2 = a^2 - b^2$$",
      workedExamplesJson: JSON.stringify([]),
      status: "SCHEDULED",
      createdById: teacher.id,
    },
  });

  const examEvent = await prisma.calendarEvent.create({
    data: {
      title: "Mid-Term Calculus Mock Assessment",
      type: "EXAM",
      startTime: makeDate(5, 10, 0),
      endTime: makeDate(5, 12, 0),
      classId: calcClass.id,
      topic: "Limits, Derivatives & Integrals",
      location: "Main Examination Room",
      description: "Timed 2-hour cumulative paper covering Chapters 1–4. Formula booklet provided.",
      status: "SCHEDULED",
      createdById: teacher.id,
    },
  });

  await prisma.calendarEvent.create({
    data: {
      title: "Winter Break — No Regular Lessons",
      type: "HOLIDAY",
      startTime: makeDate(9, 9, 0),
      endTime: makeDate(9, 18, 0),
      allDay: true,
      description: "Public holiday period. Asynchronous practice sheets remain accessible in the Resource Library.",
      status: "SCHEDULED",
      createdById: teacher.id,
    },
  });

  // Attendance records
  await prisma.attendanceRecord.createMany({
    data: [
      { eventId: lessonPast.id, studentId: nikos.id, status: "PRESENT", notes: "Active participation in proofs." },
      { eventId: lessonPast.id, studentId: sofia.id, status: "PRESENT", notes: "Presented example #2 cleanly." },
    ],
  });

  // Lesson Q&A
  await prisma.lessonQuestion.create({
    data: {
      eventId: lessonPast.id,
      authorId: nikos.id,
      content: "When proving $e^x > 1 + x$ for $x < 0$, do we apply MVT on $[x, 0]$ instead?",
      answer: "Exactly right! On $[x, 0]$ with $x < 0$, MVT gives $\\frac{1 - e^x}{-x} = e^c < e^0 = 1$. Multiplying by $-x > 0$ yields $1 - e^x < -x$, so $e^x > 1 + x$ holds for all $x \\neq 0$.",
      answeredAt: makeDate(-2, 11, 20),
    },
  });

  // Student Reschedule Request (pending teacher approval)
  await prisma.rescheduleRequest.create({
    data: {
      eventId: lessonUpcoming.id,
      studentId: sofia.id,
      requestType: "RESCHEDULE",
      proposedStart: makeDate(3, 17, 30),
      proposedEnd: makeDate(3, 19, 0),
      reason: "School physics lab runs 30 minutes late this Thursday; could we move our Analytic Geometry seminar to Friday?",
      status: "PENDING",
    },
  });

  // Notebooks (private student & shared teacher)
  await prisma.notebookPage.createMany({
    data: [
      {
        ownerId: teacher.id,
        classId: calcClass.id,
        eventId: lessonPast.id,
        section: "Shared Summaries",
        title: "MVT & Rolle's Theorem — Proof Checklist",
        content: "### Before invoking Rolle's or Lagrange's Theorem\n\n1. Verify $f$ is continuous on $[a,b]$.\n2. Verify $f$ is differentiable on $(a,b)$.\n3. Construct the auxiliary function $h(x)$ explicitly.\n\n**Canonical inequality form:**\n$$\\frac{f(b)-f(a)}{b-a} = f'(c)$$",
        isShared: true,
      },
      {
        ownerId: nikos.id,
        eventId: lessonPast.id,
        section: "Calculus",
        title: "Integration Patterns & Tricks",
        content: "Key substitutions to remember:\n- For $\\sqrt{a^2 - x^2}$, try $x = a\\sin\\theta$.\n- For $\\int \\frac{f'(x)}{f(x)}\\,dx = \\ln|f(x)| + C$.\n\nNeed to review cyclic integration by parts before Friday.",
        isShared: false,
      },
      {
        ownerId: sofia.id,
        section: "IB HL Revision",
        title: "Complex Numbers — De Moivre's Theorem",
        content: "For $z = r(\\cos\\theta + i\\sin\\theta) = re^{i\\theta}$:\n$$z^n = r^n(\\cos(n\\theta) + i\\sin(n\\theta))$$\nRoots of unity lie symmetrically on the unit circle $|z|=1$.",
        isShared: false,
      },
    ],
  });

  // Announcements
  const ann1 = await prisma.announcement.create({
    data: {
      title: "Mid-Term Calculus Mock Assessment — Syllabus & Formula Sheet",
      content: "Our timed mid-term assessment takes place in 5 days. Please review Chapters 1–4 (Limits, Continuity, Mean Value Theorem, and Integration Techniques).\n\nAllowed: Standard Aritma formula booklet (uploaded in **Resources**). Graphing calculators are **not** permitted for Section A.",
      targetType: "CLASS",
      targetClassId: calcClass.id,
      pinned: true,
      allowComments: true,
      linksJson: JSON.stringify([{ label: "Calculus Formula Sheet", url: "/resources" }]),
      authorId: teacher.id,
      publishAt: makeDate(-2, 9, 0),
    },
  });

  const ann2 = await prisma.announcement.create({
    data: {
      title: "Welcome to the New Aritma Mathematics Lab",
      content: "The interactive **Mathematics Lab** is now live for all classes. You can plot parametrized families of functions such as $f(x) = a\\sin(bx) + c$, explore geometric constructions, and collaborate on shared whiteboards during live lessons.",
      targetType: "ALL",
      pinned: false,
      allowComments: true,
      authorId: teacher.id,
      publishAt: makeDate(-5, 10, 0),
    },
  });

  await prisma.announcementRead.createMany({
    data: [
      { announcementId: ann1.id, userId: nikos.id, acknowledged: true },
      { announcementId: ann2.id, userId: nikos.id, acknowledged: true },
      { announcementId: ann2.id, userId: sofia.id, acknowledged: true },
    ],
  });

  await prisma.announcementComment.create({
    data: {
      announcementId: ann1.id,
      authorId: sofia.id,
      content: "Will improper integrals be included in Section B, or only definite and indefinite integrals?",
    },
  });

  // Assignments & Submissions + Calendar Deadline Sync
  const hw1 = await prisma.assignment.create({
    data: {
      title: "Problem Set 07: Applications of the Mean Value Theorem",
      description: "Complete all three proofs showing full domain and continuity justifications:\n\n1. Prove that $\\ln(1+x) < x$ for all $x > 0$.\n2. Let $f$ be twice differentiable with $f(0)=f(1)=f(2)=0$. Prove there exists $c \\in (0,2)$ such that $f''(c) = 0$.\n3. Show that $|\\sin b - \\sin a| \\le |b - a|$ for all real $a, b$.",
      topic: "Differential Calculus",
      targetType: "CLASS",
      classId: calcClass.id,
      lessonId: lessonPast.id,
      availableFrom: makeDate(-4, 9, 0),
      dueDate: makeDate(2, 23, 59),
      maxMarks: 20,
      gradingCriteria: "6 pts per problem + 2 pts mathematical rigor and clear notation.",
      allowLate: true,
      status: "PUBLISHED",
      createdById: teacher.id,
    },
  });

  const hw2 = await prisma.assignment.create({
    data: {
      title: "Problem Set 06: Limits & L'Hôpital's Rule",
      description: "Evaluate the following limits without using Taylor expansions unless specified:\n\n1. $\\lim_{x \\to 0} \\frac{\\sin(3x) - 3x}{x^3}$\n2. $\\lim_{x \\to \\infty} \\left(1 + \\frac{2}{x}\\right)^{3x}$\n3. $\\lim_{x \\to 0^+} x^x$",
      topic: "Limits & Continuity",
      targetType: "CLASS",
      classId: calcClass.id,
      availableFrom: makeDate(-12, 9, 0),
      dueDate: makeDate(-4, 23, 59),
      maxMarks: 20,
      gradingCriteria: "Full justification of indeterminate forms required.",
      allowLate: false,
      status: "PUBLISHED",
      createdById: teacher.id,
    },
  });

  const hw3 = await prisma.assignment.create({
    data: {
      title: "Trigonometric Equations & Unit Circle Practice",
      description: "Solve on $[0, 2\\pi)$:\n\n1. $2\\cos^2(x) - \\cos(x) - 1 = 0$\n2. $\\sin(2x) = \\sqrt{3}\\cos(x)$\n3. Verify $\\frac{1 - \\cos(2x)}{\\sin(2x)} = \\tan(x)$ and state domain restrictions.",
      topic: "Trigonometry",
      targetType: "CLASS",
      classId: algClass.id,
      availableFrom: makeDate(-3, 9, 0),
      dueDate: makeDate(3, 21, 0),
      maxMarks: 15,
      gradingCriteria: "5 pts per question including all solutions in $[0, 2\\pi)$.",
      allowLate: true,
      status: "PUBLISHED",
      createdById: teacher.id,
    },
  });

  // Sync homework deadlines into calendar
  await prisma.calendarEvent.createMany({
    data: [
      {
        title: `Deadline: ${hw1.title}`,
        type: "HOMEWORK_DEADLINE",
        startTime: hw1.dueDate,
        endTime: hw1.dueDate,
        classId: calcClass.id,
        topic: hw1.topic,
        description: "Automatic homework submission deadline.",
        linkedAssignmentId: hw1.id,
        createdById: teacher.id,
      },
      {
        title: `Deadline: ${hw3.title}`,
        type: "HOMEWORK_DEADLINE",
        startTime: hw3.dueDate,
        endTime: hw3.dueDate,
        classId: algClass.id,
        topic: hw3.topic,
        description: "Automatic homework submission deadline.",
        linkedAssignmentId: hw3.id,
        createdById: teacher.id,
      },
    ],
  });

  // Submissions
  const subNikosHw1 = await prisma.assignmentSubmission.create({
    data: {
      assignmentId: hw1.id,
      studentId: nikos.id,
      status: "SUBMITTED",
      answerText: "Problem 1: Consider f(t) = ln(1+t) on [0, x] for x > 0. Continuous on [0,x], differentiable on (0,x). By MVT, ln(1+x)/x = 1/(1+c) < 1 since c > 0.\n\nProblem 2: Applied Rolle's Theorem twice on [0,1] and [1,2] to obtain two roots of f', then once more to f' to get f''(c) = 0.\n\nProblem 3: |sin b - sin a| = |cos c||b - a| <= |b - a|.",
      answerLatex: "\\frac{\\ln(1+x) - \\ln(1)}{x - 0} = \\frac{1}{1+c} < 1 \\implies \\ln(1+x) < x",
      submittedAt: makeDate(-1, 20, 15),
      version: 1,
    },
  });

  await prisma.submissionHistory.create({
    data: {
      submissionId: subNikosHw1.id,
      version: 1,
      answerText: subNikosHw1.answerText,
      answerLatex: subNikosHw1.answerLatex,
    },
  });

  await prisma.assignmentSubmission.create({
    data: {
      assignmentId: hw1.id,
      studentId: sofia.id,
      status: "IN_PROGRESS",
      answerText: "Drafting Problem 1 and 2 — verifying interval endpoints for Rolle's theorem.",
      answerLatex: "f'(c_1) = 0, \\; f'(c_2) = 0 \\implies \\exists c \\in (c_1, c_2): f''(c) = 0",
      version: 1,
    },
  });

  await prisma.assignmentSubmission.createMany({
    data: [
      {
        assignmentId: hw2.id,
        studentId: nikos.id,
        status: "GRADED",
        answerText: "1) -9/2 via two applications of L'Hôpital. 2) e^6 using natural log transformation. 3) 1 via exp(x ln x).",
        answerLatex: "\\lim_{x\\to 0} \\frac{\\sin(3x)-3x}{x^3} = \\lim_{x\\to 0}\\frac{3\\cos(3x)-3}{3x^2} = -\\frac{9}{2}",
        submittedAt: makeDate(-5, 19, 0),
        grade: 18.5,
        feedback: "Excellent precision on all three limits. Minor deduction (-1.5) for omitting the verification that the 0/0 form holds before the second L'Hôpital step.",
        gradedAt: makeDate(-4, 14, 0),
      },
      {
        assignmentId: hw2.id,
        studentId: sofia.id,
        status: "GRADED",
        answerText: "Complete step-by-step proofs for all three indeterminate forms (0/0, 1^infinity, 0^0).",
        answerLatex: "\\lim_{x\\to 0^+} x^x = \\lim_{x\\to 0^+} e^{x\\ln x} = e^0 = 1",
        submittedAt: makeDate(-5, 16, 40),
        grade: 19.5,
        feedback: "Outstanding clarity and rigorous notation throughout. Model solution quality.",
        gradedAt: makeDate(-4, 14, 15),
      },
      {
        assignmentId: hw3.id,
        studentId: alex.id,
        status: "REVISION_REQUESTED",
        answerText: "1) cos(x)=1 or cos(x)=-1/2 -> x = 0, 2pi/3. 2) x = pi/3, pi/2.",
        answerLatex: "2\\cos^2(x) - \\cos(x) - 1 = (2\\cos x + 1)(\\cos x - 1) = 0",
        submittedAt: makeDate(-1, 17, 10),
        grade: 10,
        feedback: "Your factoring in Q1 is spot on! However, check the third quadrant for cos(x) = -1/2 (missing 4pi/3) and also check sin(2x) = sqrt(3)cos(x) for cos(x) = 0 solutions in [0, 2pi). Please revise and resubmit.",
        gradedAt: makeDate(0, 9, 30),
      },
    ],
  });

  // Private Stored Files + Resources
  const formulaFile = await saveSeedTextFile({
    originalName: "Aritma-Calculus-Formula-Sheet.txt",
    content: [
      "ARITMA — CALCULUS FORMULA & THEOREM REFERENCE",
      "==============================================",
      "1. Derivative Rules:",
      "   (u*v)' = u'v + uv'",
      "   (u/v)' = (u'v - uv') / v^2",
      "   d/dx [f(g(x))] = f'(g(x)) * g'(x)",
      "",
      "2. Mean Value Theorem:",
      "   If f is continuous on [a,b] and differentiable on (a,b),",
      "   there exists c in (a,b) such that f'(c) = (f(b)-f(a))/(b-a).",
      "",
      "3. Integration by Parts:",
      "   integral(u dv) = u*v - integral(v du)",
      "",
      "4. Fundamental Theorem of Calculus:",
      "   integral_a^b f(x) dx = F(b) - F(a), where F' = f.",
    ].join("\n"),
    mimeType: "text/plain",
    uploaderId: teacher.id,
    scopeType: "RESOURCE",
    scopeId: "seed-formula",
  });

  const worksheetFile = await saveSeedTextFile({
    originalName: "Trigonometry-Unit-Circle-Worksheet.txt",
    content: [
      "ARITMA — TRIGONOMETRY & UNIT CIRCLE WORKSHEET",
      "=============================================",
      "Exercise 1: Express sin(3x) purely in terms of sin(x).",
      "Exercise 2: Solve sin(x) + cos(x) = 1 on [0, 2*pi).",
      "Exercise 3: Prove tan(x/2) = sin(x) / (1 + cos(x)).",
    ].join("\n"),
    mimeType: "text/plain",
    uploaderId: teacher.id,
    scopeType: "RESOURCE",
    scopeId: "seed-trig",
  });

  const res1 = await prisma.resource.create({
    data: {
      title: "Calculus Theorems & Integration Formula Sheet",
      description: "Compact reference sheet covering derivatives, MVT, L'Hôpital's rule, and standard integrals.",
      resourceType: "FORMULA_SHEET",
      folder: "Calculus HL/Reference",
      educationalLevel: "Grade 12 / IB HL",
      topic: "Calculus",
      chapter: "Chapters 1–4",
      tags: "calculus,formulas,exam,integrals",
      fileId: formulaFile.id,
      classId: calcClass.id,
      isPublicToAllStudents: false,
      uploadedById: teacher.id,
    },
  });

  await prisma.storedFile.update({
    where: { id: formulaFile.id },
    data: { scopeId: res1.id },
  });

  const res2 = await prisma.resource.create({
    data: {
      title: "Trigonometric Identities & Unit Circle Practice Set",
      description: "Structured exercises with graduated difficulty from double-angle formulas to general equations.",
      resourceType: "WORKSHEET",
      folder: "Algebra & Trig/Worksheets",
      educationalLevel: "Grade 11",
      topic: "Trigonometry",
      chapter: "Chapter 5",
      tags: "trigonometry,identities,unit-circle",
      fileId: worksheetFile.id,
      classId: algClass.id,
      isPublicToAllStudents: false,
      uploadedById: teacher.id,
    },
  });

  await prisma.storedFile.update({
    where: { id: worksheetFile.id },
    data: { scopeId: res2.id },
  });

  await prisma.resource.create({
    data: {
      title: "3Blue1Brown — Essence of Calculus (Visual Intuition)",
      description: "Curated video lecture series exploring geometric intuition behind derivatives and integrals.",
      resourceType: "VIDEO_LINK",
      folder: "General/Visual Intuition",
      educationalLevel: "All Levels",
      topic: "Calculus",
      chapter: "Foundations",
      tags: "video,visual,calculus",
      externalUrl: "https://www.3blue1brown.com/topics/calculus",
      isPublicToAllStudents: true,
      uploadedById: teacher.id,
    },
  });

  await prisma.resourceFavorite.create({
    data: { userId: nikos.id, resourceId: res1.id },
  });

  // Math Lab Workspaces
  await prisma.mathWorkspace.createMany({
    data: [
      {
        title: "Parametric Wave & Derivative Explorer",
        mode: "GRAPH",
        dataJson: JSON.stringify({
          functions: [
            { id: "f1", expr: "a * sin(b * x) + c", color: "#3B4CCA", visible: true, showDerivative: true },
            { id: "f2", expr: "0.2 * x^2 - 2", color: "#2F7D6D", visible: true, showDerivative: false },
          ],
          sliders: [
            { name: "a", value: 2, min: -5, max: 5, step: 0.1 },
            { name: "b", value: 1.5, min: 0.2, max: 4, step: 0.1 },
            { name: "c", value: 0, min: -4, max: 4, step: 0.2 },
          ],
          viewport: { xMin: -8, xMax: 8, yMin: -6, yMax: 6 },
        }),
        ownerId: teacher.id,
        classId: calcClass.id,
        isSharedWithClass: true,
        isCollaborative: false,
      },
      {
        title: "Live Lesson Whiteboard — Integration by Parts",
        mode: "WHITEBOARD",
        dataJson: JSON.stringify({
          strokes: [],
          stamps: [
            { id: "s1", x: 48, y: 56, latex: "\\int u\\,dv = u v - \\int v\\,du" },
          ],
        }),
        ownerId: teacher.id,
        classId: calcClass.id,
        isSharedWithClass: true,
        isCollaborative: true,
      },
    ],
  });

  // Interactive Quiz / Assessment
  const quiz1 = await prisma.quiz.create({
    data: {
      title: "Diagnostic Check: Derivatives & Tangents",
      description: "Quick 15-minute formative assessment covering derivative rules, tangent lines, and stationary points.",
      topic: "Differential Calculus",
      classId: calcClass.id,
      timeLimitMinutes: 15,
      randomizeQuestions: false,
      dueDate: makeDate(4, 22, 0),
      published: true,
      createdById: teacher.id,
      questions: {
        create: [
          {
            orderIndex: 0,
            type: "MCQ",
            prompt: "What is the derivative of $f(x) = \\ln(x^2 + 1)$?",
            optionsJson: JSON.stringify([
              "$\\frac{1}{x^2+1}$",
              "$\\frac{2x}{x^2+1}$",
              "$\\frac{2x}{(x^2+1)^2}$",
              "$2x\\ln(x^2+1)$",
            ]),
            correctAnswer: "1",
            explanation: "By the chain rule, $(\\ln u)' = \\frac{u'}{u} = \\frac{2x}{x^2+1}$.",
            points: 2,
          },
          {
            orderIndex: 1,
            type: "NUMERICAL",
            prompt: "Find the slope of the tangent line to $y = x^3 - 2x + 5$ at $x = 2$.",
            correctAnswer: "10",
            explanation: "$y' = 3x^2 - 2$, so at $x = 2$, $y'(2) = 3(4) - 2 = 10$.",
            points: 2,
          },
          {
            orderIndex: 2,
            type: "MATH_EXPR",
            prompt: "Enter the derivative of $g(x) = 3x^2 + 4x$ as an algebraic expression in $x$ (e.g. `6*x + 4`).",
            correctAnswer: "6*x + 4",
            explanation: "Differentiating term by term gives $6x + 4$.",
            points: 2,
          },
          {
            orderIndex: 3,
            type: "TRUE_FALSE",
            prompt: "True or False: Every function that is continuous at $x = a$ is also differentiable at $x = a$.",
            optionsJson: JSON.stringify(["True", "False"]),
            correctAnswer: "False",
            explanation: "False — for example, $f(x) = |x|$ is continuous at $x=0$ but not differentiable there.",
            points: 2,
          },
          {
            orderIndex: 4,
            type: "WRITTEN",
            prompt: "Explain briefly why $f(x) = x^3 + x + 1$ has exactly one real root.",
            correctAnswer: "",
            explanation: "$f'(x) = 3x^2 + 1 > 0$ everywhere, so $f$ is strictly increasing; combined with $\\lim_{x\\to \\pm\\infty} f(x) = \\pm\\infty$ and IVT, it crosses zero exactly once.",
            points: 4,
          },
        ],
      },
    },
  });

  await prisma.calendarEvent.create({
    data: {
      title: `Quiz Due: ${quiz1.title}`,
      type: "EXAM",
      startTime: quiz1.dueDate!,
      endTime: quiz1.dueDate!,
      classId: calcClass.id,
      topic: quiz1.topic,
      description: "Interactive assessment deadline synchronized automatically.",
      linkedQuizId: quiz1.id,
      createdById: teacher.id,
    },
  });

  // Seed one graded quiz attempt for Sofia so progress analytics are immediately rich
  const quizQuestions = await prisma.quizQuestion.findMany({
    where: { quizId: quiz1.id },
    orderBy: { orderIndex: "asc" },
  });
  await prisma.quizAttempt.create({
    data: {
      quizId: quiz1.id,
      studentId: sofia.id,
      answersJson: JSON.stringify({
        [quizQuestions[0].id]: "1",
        [quizQuestions[1].id]: "10",
        [quizQuestions[2].id]: "6x+4",
        [quizQuestions[3].id]: "False",
        [quizQuestions[4].id]: "f'(x) = 3x^2 + 1 > 0 for all real x, so f is strictly increasing. Since f(-1)=-1 and f(0)=1, by IVT there is a unique real root in (-1, 0).",
      }),
      autoScore: 8,
      manualScore: 4,
      totalScore: 12,
      maxScore: 12,
      status: "GRADED",
      teacherFeedback: "Perfect reasoning combining strict monotonicity with the Intermediate Value Theorem.",
      startedAt: makeDate(-1, 15, 0),
      submittedAt: makeDate(-1, 15, 11),
    },
  });

  // Conversations & Messages (Direct teacher-student + Class channels)
  const dmNikos = await prisma.conversation.create({
    data: {
      type: "DIRECT",
      title: "Dr. Elena Vance & Nikos Papadopoulos",
      participants: {
        create: [{ userId: teacher.id }, { userId: nikos.id }],
      },
      messages: {
        create: [
          {
            senderId: nikos.id,
            content: "Hello Dr. Vance! For Problem 2 on Problem Set 07, is applying Rolle's theorem consecutively on $[0,1]$ and $[1,2]$ sufficient?",
            hasMath: true,
            createdAt: makeDate(-1, 18, 40),
          },
          {
            senderId: teacher.id,
            content: "Yes, Nikos — that's the cleanest approach. Just be sure to explicitly state why $f'$ is continuous on $[c_1, c_2]$ and differentiable on $(c_1, c_2)$ before the second application.",
            hasMath: true,
            createdAt: makeDate(-1, 19, 5),
          },
        ],
      },
    },
  });

  await prisma.conversation.create({
    data: {
      type: "DIRECT",
      title: "Dr. Elena Vance & Sofia Dimitriou",
      participants: {
        create: [{ userId: teacher.id }, { userId: sofia.id }],
      },
      messages: {
        create: [
          {
            senderId: sofia.id,
            content: "Καλησπέρα! Ανέβασα αίτημα μεταφοράς του μαθήματος της Πέμπτης λόγω εργαστηρίου Φυσικής.",
            hasMath: false,
            createdAt: makeDate(0, 10, 15),
          },
        ],
      },
    },
  });

  await prisma.conversation.create({
    data: {
      type: "CLASS_CHANNEL",
      title: "Calculus & Analysis HL — Discussion",
      classId: calcClass.id,
      participants: {
        create: [
          { userId: teacher.id },
          { userId: nikos.id },
          { userId: sofia.id },
        ],
      },
      messages: {
        create: [
          {
            senderId: teacher.id,
            content: "Welcome to the Calculus HL channel! Feel free to post questions about this week's integrals using `$...$` LaTeX syntax, e.g., `$\\int_0^\\pi \\sin(x)\\,dx = 2$`. ",
            hasMath: true,
            createdAt: makeDate(-3, 12, 0),
          },
        ],
      },
    },
  });

  // Learning Goals
  await prisma.learningGoal.createMany({
    data: [
      {
        studentId: nikos.id,
        title: "Master all standard integration techniques without notes",
        topic: "Integral Calculus",
        targetDate: makeDate(21, 18, 0),
        progressPct: 72,
      },
      {
        studentId: nikos.id,
        title: "Achieve 95%+ on Mid-Term Calculus Mock Assessment",
        topic: "Differential Calculus",
        targetDate: makeDate(5, 12, 0),
        progressPct: 88,
      },
      {
        studentId: sofia.id,
        title: "Complete IB HL Past Paper 1 (2022–2025)",
        topic: "Exam Preparation",
        targetDate: makeDate(30, 18, 0),
        progressPct: 65,
      },
      {
        studentId: alex.id,
        title: "Memorize & derive all unit circle special angles effortlessly",
        topic: "Trigonometry",
        targetDate: makeDate(14, 18, 0),
        progressPct: 80,
      },
    ],
  });

  // Notifications
  await prisma.notification.createMany({
    data: [
      {
        userId: teacher.id,
        category: "ASSIGNMENT",
        title: "New homework submission",
        body: "Nikos Papadopoulos submitted Problem Set 07: Applications of the Mean Value Theorem.",
        linkUrl: "/homework",
        groupKey: "submissions",
      },
      {
        userId: teacher.id,
        category: "LESSON",
        title: "Reschedule request pending",
        body: "Sofia Dimitriou requested to move Conic Sections: Ellipses & Hyperbolas.",
        linkUrl: "/calendar",
        groupKey: "calendar",
      },
      {
        userId: teacher.id,
        category: "MESSAGE",
        title: "New message from Sofia Dimitriou",
        body: "Καλησπέρα! Ανέβασα αίτημα μεταφοράς του μαθήματος της Πέμπτης...",
        linkUrl: "/messages",
        groupKey: "messages",
      },
      {
        userId: nikos.id,
        category: "GRADE",
        title: "Assignment graded: 18.5 / 20",
        body: "Dr. Elena Vance graded Problem Set 06: Limits & L'Hôpital's Rule.",
        linkUrl: "/homework",
        groupKey: "grades",
      },
      {
        userId: nikos.id,
        category: "LESSON",
        title: "Upcoming lesson today at 16:30",
        body: "Integration by Parts & Substitution — Calculus & Analysis HL",
        linkUrl: "/calendar",
        groupKey: "lessons",
      },
      {
        userId: alex.id,
        category: "GRADE",
        title: "Revision requested on Trigonometry Practice",
        body: "Dr. Elena Vance left feedback on your submission and opened resubmission.",
        linkUrl: "/homework",
        groupKey: "grades",
      },
    ],
  });

  // Pending invitation sample
  await prisma.invitation.create({
    data: {
      token: generateOpaqueToken(20),
      email: "maria.k@example.com",
      studentName: "Maria Konstantinou",
      educationalLevel: "Grade 12 / 3rd Lyceum",
      classIdsJson: JSON.stringify([calcClass.id]),
      expiresAt: makeDate(7, 23, 59),
      createdById: teacher.id,
    },
  });

  // Audit logs
  await prisma.auditLog.createMany({
    data: [
      {
        actorId: teacher.id,
        action: "WORKSPACE_INITIALIZED",
        entityType: "SYSTEM",
        entityId: "aritma",
        detailsJson: JSON.stringify({ classes: 3, students: 3 }),
      },
      {
        actorId: teacher.id,
        action: "INVITATION_CREATED",
        entityType: "INVITATION",
        entityId: "maria.k@example.com",
        detailsJson: JSON.stringify({ email: "maria.k@example.com" }),
      },
      {
        actorId: teacher.id,
        action: "ASSIGNMENT_GRADED",
        entityType: "SUBMISSION",
        entityId: dmNikos.id,
        detailsJson: JSON.stringify({ student: "Nikos Papadopoulos", score: 18.5 }),
      },
    ],
  });

  console.log("Seed complete!");
  console.log("Teacher login: elena@aritma.edu / Aritma2026!");
  console.log("Student logins: nikos@aritma.edu, sofia@aritma.edu, alex@aritma.edu / Student2026!");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
