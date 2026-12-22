export type Locale = "en" | "el";

const dictionaries = {
  en: {
    nav: {
      overview: "Overview",
      calendar: "Calendar",
      announcements: "Announcements",
      homework: "Exercises",
      lessons: "Lessons",
      resources: "Library",
      mathLab: "Math Lab & Whiteboard",
      messages: "Messages",
      progress: "Progress",
      settings: "Settings",
      students: "Students",
      classes: "Classes",
      gradebook: "Gradebook",
      administration: "Administration",
      workspace: "Main Menu",
      teaching: "Teacher Tools",
    },
    common: {
      searchPlaceholder: "Search lessons, exercises, files... (⌘K)",
      notifications: "Notifications",
      markAllRead: "Mark all read",
      noNotifications: "You're all caught up.",
      signOut: "Sign out",
      save: "Save",
      cancel: "Cancel",
      create: "Create",
      edit: "Edit",
      delete: "Delete",
      loading: "Loading...",
      download: "Download",
      exportCsv: "Export CSV",
      all: "All",
      teacher: "Teacher",
      student: "Student",
      today: "Today",
      upcoming: "Upcoming",
      overdue: "Overdue",
    },
    dashboard: {
      goodMorning: "Good morning",
      goodAfternoon: "Good afternoon",
      goodEvening: "Good evening",
      todaysLessons: "Today's Lessons",
      awaitingGrading: "To Grade",
      unreadMessages: "Unread Messages",
      activeStudents: "Active Students",
      upcomingLessons: "Upcoming Lessons",
      pendingHomework: "Pending Exercises",
      averageGrade: "Average Grade",
      attendanceRate: "Attendance",
    },
    status: {
      NOT_STARTED: "Not started",
      IN_PROGRESS: "In progress",
      SUBMITTED: "Submitted",
      UNDER_REVIEW: "Under review",
      GRADED: "Graded",
      REVISION_REQUESTED: "Revision needed",
      OVERDUE: "Overdue",
      SCHEDULED: "Scheduled",
      COMPLETED: "Completed",
      CANCELLED: "Cancelled",
      RESCHEDULE_REQUESTED: "Reschedule requested",
      PUBLISHED: "Active",
      DRAFT: "Draft",
      ARCHIVED: "Archived",
    },
  },
  el: {
    nav: {
      overview: "Αρχική",
      calendar: "Ημερολόγιο",
      announcements: "Ανακοινώσεις",
      homework: "Ασκήσεις",
      lessons: "Μαθήματα",
      resources: "Βιβλιοθήκη",
      mathLab: "Πίνακας & Εργαστήριο",
      messages: "Μηνύματα",
      progress: "Πρόοδος",
      settings: "Ρυθμίσεις",
      students: "Μαθητές",
      classes: "Τμήματα",
      gradebook: "Βαθμολόγιο",
      administration: "Διαχείριση",
      workspace: "Κύριο Μενού",
      teaching: "Εργαλεία Καθηγητή",
    },
    common: {
      searchPlaceholder: "Αναζήτηση σε μαθήματα, ασκήσεις, υλικό... (⌘K)",
      notifications: "Ειδοποιήσεις",
      markAllRead: "Όλες ως αναγνωσμένες",
      noNotifications: "Δεν έχεις νέες ειδοποιήσεις.",
      signOut: "Έξοδος",
      save: "Αποθήκευση",
      cancel: "Ακύρωση",
      create: "Δημιουργία",
      edit: "Επεξεργασία",
      delete: "Διαγραφή",
      loading: "Φόρτωση...",
      download: "Λήψη",
      exportCsv: "Εξαγωγή CSV",
      all: "Όλα",
      teacher: "Καθηγητής",
      student: "Μαθητής",
      today: "Σήμερα",
      upcoming: "Προσεχή",
      overdue: "Εκπρόθεσμες",
    },
    dashboard: {
      goodMorning: "Καλημέρα",
      goodAfternoon: "Καλό απόγευμα",
      goodEvening: "Καλησπέρα",
      todaysLessons: "Σημερινά Μαθήματα",
      awaitingGrading: "Προς Διόρθωση",
      unreadMessages: "Νέα Μηνύματα",
      activeStudents: "Ενεργοί Μαθητές",
      upcomingLessons: "Επόμενα Μαθήματα",
      pendingHomework: "Εκκρεμείς Ασκήσεις",
      averageGrade: "Μέσος Όρος",
      attendanceRate: "Παρουσίες",
    },
    status: {
      NOT_STARTED: "Δεν ξεκίνησε",
      IN_PROGRESS: "Σε εξέλιξη",
      SUBMITTED: "Υποβλήθηκε",
      UNDER_REVIEW: "Υπό διόρθωση",
      GRADED: "Βαθμολογήθηκε",
      REVISION_REQUESTED: "Χρειάζεται διόρθωση",
      OVERDUE: "Εκπρόθεσμη",
      SCHEDULED: "Προγραμματισμένο",
      COMPLETED: "Ολοκληρώθηκε",
      CANCELLED: "Ακυρώθηκε",
      RESCHEDULE_REQUESTED: "Αίτημα αλλαγής ώρας",
      PUBLISHED: "Ενεργή",
      DRAFT: "Πρόχειρο",
      ARCHIVED: "Αρχείο",
    },
  },
} as const;

export type Dictionary = (typeof dictionaries)["en"] | (typeof dictionaries)["el"];

export function getDict(locale: Locale): Dictionary {
  return locale === "en" ? dictionaries.en : dictionaries.el;
}

export function formatLocalizedDate(
  date: Date | string,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" }
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "el-GR", options).format(d);
}

export function formatLocalizedTime(date: Date | string, locale: Locale): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "el-GR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}
