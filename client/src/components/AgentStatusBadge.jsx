import { ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import { useAgent } from '../context/AgentContext';

const STATUS_STYLES = {
  CONNECTED: {
    label: 'Connected',
    wrapper: 'bg-teal/10 text-teal border-teal/25',
    dot: 'bg-teal',
    Icon: Wifi,
  },
  DISCONNECTED: {
    label: 'Disconnected',
    wrapper: 'bg-amber/10 text-amber border-amber/25',
    dot: 'bg-amber',
    Icon: WifiOff,
  },
  FOCUSING: {
    label: 'Focusing',
    wrapper: 'bg-deep-indigo text-white border-primary/40 shadow-sm',
    dot: 'bg-teal animate-pulse',
    Icon: ShieldCheck,
  },
};

export default function AgentStatusBadge({ compact = false }) {
  const { status } = useAgent();
  const config = STATUS_STYLES[status] || STATUS_STYLES.DISCONNECTED;
  const { label, wrapper, dot, Icon } = config;

  return (
    <span
      role="status"
      aria-label={`Desktop agent status: ${label}`}
      className={`inline-flex items-center gap-2 rounded-full border font-medium transition-colors ${
        compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs'
      } ${wrapper}`}
    >
      <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
