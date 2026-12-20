import { Board } from '../../board'
import { Panel } from '../../app/Panel'
import { Icon } from '../../app/controls'
import { register, useActivity, type ModeDefinition } from '../../app/mode'
import type { ModeRegistration } from '../../app/start'
import { initial, restore, restart, attempt, isDark, preferences, type Session } from './session'

export const definition: ModeDefinition<Session> = {
  initial, restore, reset: restart,
  View({ activity }) {
    const session = useActivity(activity)
    const { target, feedback, orientation, preference } = session
    const success = feedback?.result === 'correct'
    return <>
      <Board pieces={{}} bottom={orientation === 'White' ? 'w' : 'b'} coordinates={false}
        onSquare={square => activity.commit(attempt(activity.getSnapshot(), square))}/>
      <Panel>
        <section aria-live="polite" aria-atomic="true">
          <span className="overline">Find the square</span>
          <div className={'target' + (isDark(target) ? ' ink' : '')}>{target}</div>
          <div className="headline">{feedback ? <>
            <h2 className={'inline ' + (success ? 'success' : 'error')}><Icon name={success ? 'tick' : 'cross'}/>{success ? 'Correct' : 'Try again'}</h2>
            <p>{success ? 'You found ' + feedback.square + '.' : 'You selected ' + feedback.square + '. Find ' + target + ' to continue.'}</p>
          </> : <><h2>Your turn</h2><p>Select {target} on the board.</p></>}</div>
        </section>
        <section><h3>Session</h3>
          <div className="row">Correct / attempts<span className="mono">{session.correct} / {session.attempts}</span></div>
          <div className="row">Current orientation<strong>{orientation}</strong></div>
        </section>
        <section><h3>Next session</h3>
          <div className="segments" role="group" aria-label="Orientation">{preferences.map(option =>
            <button key={option} aria-pressed={preference === option} onClick={() => activity.commit({ ...session, preference: option })}>{option}</button>
          )}</div>
          <button className="btn primary" onClick={activity.reset}><Icon name="reset"/>Restart session</button>
        </section>
        <button className="quiet" onClick={activity.clear}><Icon name="clear"/>Clear saved activity</button>
      </Panel>
    </>
  },
}
const install: ModeRegistration = (storage, evaluate) => register('vision', definition, storage, evaluate)
export default install
