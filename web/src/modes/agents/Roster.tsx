import { useRef } from 'react'
import { Panel } from '../../app/Panel'
import { Icon } from '../../app/controls'
import { profiles, findProfile } from './profiles'

interface RosterProps {
  selectedId: string
  savedOpponentId?: string
  available: boolean
  onClear(): void
  onSelect(id: string): void
  onStart(id: string): void
  onResume(id: string): void
}

export function Roster({selectedId, savedOpponentId, available, onClear, onSelect, onStart, onResume}: RosterProps) {
  const selected = findProfile(selectedId) ?? profiles[0]
  const saved = findProfile(savedOpponentId)
  const heading = useRef<HTMLHeadingElement>(null)
  function select(id: string) {
    onSelect(id)
    if (window.matchMedia('(max-width:800px)').matches) {
      heading.current?.focus({preventScroll:true})
      heading.current?.closest('section')?.scrollIntoView({block:'start'})
    }
  }
  const assets = './assets/agents/'
  return <>
    <div className="roster" role="group" aria-label="Agent roster">
      {profiles.map(profile => <button type="button" key={profile.id} className="profile"
        style={{textAlign:'left'}} aria-current={profile === selected || undefined}
        onClick={() => select(profile.id)}>
        <span className="portrait"><img src={assets + profile.artwork.portrait} alt=""/></span>
        {profile === selected && <span className="chosen"><Icon name="tick"/></span>}
        <b>{profile.name}</b><small>{profile.elo} Elo</small>
      </button>)}
    </div>
    <Panel>
      <section>
        <span className="overline">Agent profile</span>
        <img className="profile-art" src={assets + selected.artwork.full_body} alt={selected.name + ' in full costume'}/>
        <div className="headline"><h2 ref={heading} tabIndex={-1}>{selected.name}</h2><span className="mono">Target Elo {selected.elo}</span></div>
        <p>{selected.about}</p>
      </section>
      <section>{available ? <>
        <h3>Play available</h3>
        <button className="btn primary" onClick={() => onStart(selected.id)}>Start game <Icon name="arrow"/></button>
        {saved && <button className="btn" onClick={() => onResume(saved.id)}>Resume game with {saved.name}</button>}
        <button className="quiet" onClick={onClear}><Icon name="clear"/>Clear saved activity</button>
      </> : <>
        <h3 className="inline"><Icon name="offline"/>Play unavailable</h3>
        <p>All 12 profiles are available offline.</p>
      </>}</section>
    </Panel>
  </>
}
