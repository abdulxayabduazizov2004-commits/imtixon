import {
  Briefcase, Building2, FileText, Gavel, Globe, HeartHandshake, Landmark, Scale, Shield, Users, type LucideProps,
} from "lucide-react";

const MAP = {
  scale: Scale,
  "heart-handshake": HeartHandshake,
  briefcase: Briefcase,
  users: Users,
  shield: Shield,
  building: Building2,
  "file-text": FileText,
  landmark: Landmark,
  gavel: Gavel,
  globe: Globe,
} as const;

export const ICON_OPTIONS = Object.keys(MAP) as (keyof typeof MAP)[];

export function ServiceIcon({ name, ...props }: { name: string } & LucideProps) {
  const Icon = MAP[name as keyof typeof MAP] ?? Scale;
  return <Icon {...props} />;
}
