import mark from '../../assets/daybreak.svg'

export function Masthead({ label }: { label?: string }) {
  return <span className="brand flex items-center">
    <img className="brand-icon" src={mark} width="33" height="33" alt="" draggable={false} />
    <span>Daybreak</span>{label && <small>{label}</small>}
  </span>
}
