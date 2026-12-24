// What a newcomer comes to ask, and the place that answers it. The home page shows them, and so does the search before
// anything is typed. The words are question.<key>.
import type { Site } from '@/lib/dto'

export interface Question {
  key: string
  icon: string
  href: string
}
/** `module`: the group the answer is about; without it the page opens with its own first one. */
export function questionsOf(site: Site, module = ''): Question[] {
  const linkTo = (path: string, params: Readonly<Record<string, string>> = {}, part = '') => {
    const query = new URLSearchParams({ ...(module && { module }), ...params }).toString()
    return `${path}${query && '?'}${query}${part}`
  }
  return [
    { key: 'passed', icon: 's-pass', href: linkTo('/results', { show: 'yes' }, '#learners') },
    { key: 'help', icon: 'flag', href: linkTo('/results', { show: 'no' }, '#learners') },
    ...(site.activity ? [{ key: 'worked', icon: 'calendar', href: linkTo('/activity') }] : []),
    { key: 'marks', icon: 'route', href: '/how' },
    { key: 'build', icon: 'sign', href: linkTo('/guide') },
    { key: 'share', icon: 'printer', href: linkTo('/reports/group') },
  ]
}
