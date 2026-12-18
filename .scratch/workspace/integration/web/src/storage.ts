export function storeActivity(key:string, activity:unknown):boolean {
  try {
    if (activity===null) localStorage.removeItem(key)
    else localStorage.setItem(key,JSON.stringify(activity))
    return true
  } catch {return false}
}
