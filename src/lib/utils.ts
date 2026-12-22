import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function getStatusStyle(status: string): string {
  switch (status) {
    case "GRADED":
    case "COMPLETED":
    case "PRESENT":
    case "APPROVED":
    case "ACTIVE":
    case "PUBLISHED":
      return "bg-[#EDFFB8] text-[#567004] border-[#B9DB51] dark:bg-lime-500/20 dark:text-lime-300 dark:border-lime-500/35";
    case "SUBMITTED":
    case "UNDER_REVIEW":
    case "SCHEDULED":
      return "bg-[#F5FFD7] text-[#729508] border-[#D2EA88] dark:bg-lime-500/15 dark:text-lime-200 dark:border-lime-500/30";
    case "IN_PROGRESS":
    case "REVISION_REQUESTED":
    case "RESCHEDULE_REQUESTED":
    case "PENDING":
    case "LATE":
      return "bg-[#FFE3D1] text-[#D5661B] border-[#FD9647] dark:bg-orange-500/20 dark:text-orange-300 dark:border-orange-500/35";
    case "OVERDUE":
    case "CANCELLED":
    case "ABSENT":
    case "DECLINED":
    case "INACTIVE":
      return "bg-danger-soft text-danger border-danger/30";
    default:
      return "bg-surface-subtle text-ink-secondary border-border";
  }
}

export function getEventTypeColor(type: string): string {
  switch (type) {
    case "INDIVIDUAL_LESSON":
      return "#D5661B";
    case "GROUP_LESSON":
      return "#729508";
    case "EXAM":
      return "#C82333";
    case "HOMEWORK_DEADLINE":
      return "#FD9647";
    case "MEETING":
      return "#8F5A00";
    case "HOLIDAY":
      return "#7A6B5C";
    default:
      return "#D5661B";
  }
}
