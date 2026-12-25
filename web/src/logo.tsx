import { MakeLogo } from './MakeLogo';

const Glyph = () => (
  <g stroke="#fff" strokeWidth="36" strokeLinecap="round" strokeLinejoin="round" fill="none">
    <path d="M128 232v-6c0-40 32-72 72-72h176M326 104l50 50-50 50" />
    <path d="M384 280v6c0 40-32 72-72 72H136M186 308l-50 50 50 50" />
  </g>);
export const Logo = ({ className = 'h-8 w-8' }: { className?: string }) => <MakeLogo product="Convert" glyph={<Glyph />} showText className={className} />;
