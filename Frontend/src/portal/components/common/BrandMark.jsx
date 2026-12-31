import { Scissors } from 'lucide-react';
export function BrandMark() {
    return (<div className="brand-mark" aria-label="Atelier certificate management">
      <span className="brand-icon"><Scissors size={20} strokeWidth={2.2}/></span>
      <span className="brand-copy"><strong>atelier<span>.</span></strong><small>TRAINING CENTER</small></span>
    </div>);
}
