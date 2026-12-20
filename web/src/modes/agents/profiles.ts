import profiles from '../../../../docs/design/assets/agents/profiles.json'

export { profiles }
export const findProfile = (id: unknown) => profiles.find(profile => profile.id === id)

const fields = ['id', 'intro', 'name', 'elo', 'about'] as const

export function compatible(value: unknown): boolean {
  if (!Array.isArray(value) || value.length !== profiles.length) return false
  return profiles.every(profile => value.some(entry =>
    entry && fields.every(field => entry[field] === profile[field])))
}
