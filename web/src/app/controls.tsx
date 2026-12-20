const icons = {
  board:'M3 3H21V21H3Z M3 9H21M3 15H21M9 3V21M15 3V21 M4 4H8V8H4Z M16 16H20V20H16Z',
  eye:'M1.5 12Q12 -3 22.5 12Q12 27 1.5 12Z M15.5 12A3.5 3.5 0 1 1 8.5 12A3.5 3.5 0 1 1 15.5 12Z',
  puzzle:'M3 21V14A3 3 0 1 0 3 9V5H9A3 3 0 1 1 15 5H19V10A3 3 0 1 1 19 16V21H3Z',
  agent:'M3 9L6 6H18L21 9V19H3Z M12 6V2 M10 2H14 M8 11V14 M16 11V14 M1 11V15 M23 11V15',
  book:'M3 5H9L12 7L15 5H21V18H15L12 20L9 18H3Z M12 7V20',
  tick:'M4 12L10 18L20 6',
  cross:'M5 5L19 19 M5 19L19 5',
  flip:'M3 8H21L16 3 M21 16H3L8 21',
  reset:'M4 10A8.5 8.5 0 1 1 6 18 M4 4V10H10',
  clear:'M4 6H20M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17 M14 10V17',
  arrow:'M3 12H20L14 6M20 12L14 18',
  back:'M21 12H4L10 6M4 12L10 18',
  loading:'M20 12A8 8 0 1 1 12 4',
  offline:'M2 2L22 22 M5 12L3 14V18H11 M8 5A7 7 0 0 1 19 11A4 4 0 0 1 21 17',
  alert:'M12 3L22 21H2Z M12 10V14 M12 17V18'
}
export function Icon({name}: {name: keyof typeof icons}) {
  return <svg aria-hidden="true" className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"><path d={icons[name]}/></svg>
}
export function Switch({label, checked, onChange}: {label:string; checked:boolean; onChange:(value:boolean)=>void}) {
  return <button type="button" role="switch" className="switch" aria-checked={checked} onClick={()=>onChange(!checked)}>{label}<span className="track"/></button>
}
