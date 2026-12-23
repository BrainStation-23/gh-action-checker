// One learner's result, or many, as a document and a workbook.
import { isJoined } from '@/lib/joined'
import { categoryOf, isWeighed, lostOf, markOf, meanOf, projectTitle, reasonsOf, statusWord, toFix } from '@/lib/results'
import { builtKeys, techLook } from '@/lib/tech'
import type { Learner, Mark, Module } from '@/lib/dto'
import type { Words } from '@/lib/words'
import type { Block } from '@/lib/files/blocks'
import type { Paper } from '@/lib/files/save'
import type { Sheet } from '@/lib/files/xlsx'

const some = (list: Block[], show: boolean): Block[] => (show ? list : [])
const round = (value: number) => Number(value.toFixed(1))
/** A cell stays empty where the mark weighs nothing: a 0 would pull down an average worked out in the sheet. */
const figure = (mark: Mark, value: number) => (isWeighed(mark) ? round(value) : '')

export function reportPaper(module: Module, learners: Learner[], words: Words): Paper {
  const { t, num, digits, list, when, site } = words
  const { items } = module.scoring
  const one = learners.length === 1 ? learners[0] : undefined
  const title = one ? one.name : t('export.title', { module: module.title, n: learners.length })
  const result = (learner: Learner) => t(learner.passed ? 'passed' : 'notyet')
  const stacks = (learner: Learner) =>
    builtKeys(learner)
      .map(key => techLook(site, key).name)
      .join(', ') || '-'
  const count = (value: number | null | undefined) => (value === null || value === undefined ? '-' : digits(value))
  const testsOf = (learner: Learner) => learner.checks.test?.items ?? []

  const learnerBlocks = (learner: Learner): Block[] => {
    const fix = toFix(module, learner)
    const tests = testsOf(learner)
    return [
      {
        kind: 'p',
        text: `${result(learner)} · ${num(learner.percent)}% · ${t('marks.of', { a: learner.earned, b: learner.total })}${learner.band ? ` · ${learner.band}` : ''}`,
      },
      ...some([{ kind: 'p', text: t('needs', { list: list(learner.needs) }) }], learner.needs.length > 0),
      { kind: 'meta', text: `${t('project')}: ${projectTitle(module, learner.project)}` },
      { kind: 'meta', text: `${t('stack')}: ${stacks(learner)}` },
      { kind: 'meta', text: `${learner.repo}${learner.commit ? ` @ ${learner.commit}` : ''}` },
      ...some(
        [
          { kind: 'h3', text: t('report.fix') },
          ...fix.map(({ item, mark }, at): Block => ({
            kind: 'item',
            label: `${digits(at + 1)}.`,
            text: `${item.title}: ${t('winback', { n: lostOf(mark) })}`,
            note: reasonsOf(mark.detail).join('; '),
          })),
        ],
        fix.length > 0,
      ),
      { kind: 'h3', text: t('marks') },
      {
        kind: 'table',
        head: [t('item'), t('category'), t('result'), t('marks')],
        widths: [38, 24, 18, 20],
        rows: items.map(item => {
          const mark = markOf(module, learner, item.key)
          return [
            item.title,
            categoryOf(module, item.category).title,
            statusWord(module, mark.status),
            isWeighed(mark) ? t('of', { a: mark.earned, b: mark.marks }) : '-',
          ]
        }),
      },
      ...some(
        [
          { kind: 'h3', text: t('report.tests') },
          {
            kind: 'table',
            head: [t('part'), t('result'), t('test.passed'), t('test.failed'), t('test.skipped'), t('coverage')],
            widths: [30, 16, 12, 12, 14, 16],
            rows: tests.map(part => [
              isJoined(module) ? (part.name ?? '') : `${part.stack ?? ''} · ${part.path ?? ''}`,
              statusWord(module, part.status),
              count(part.passed),
              count(part.failed),
              count(part.skipped),
              part.coverage === null || part.coverage === undefined ? '-' : `${num(part.coverage)}%`,
            ]),
          },
        ],
        tests.length > 0,
      ),
    ]
  }

  const blocks = (): Block[] => {
    const head: Block[] = [
      { kind: 'title', text: title },
      { kind: 'meta', text: [module.title, module.week, t('checked', { when: when(module.updated) })].filter(Boolean).join(' · ') },
    ]
    if (one) return [...head, { kind: 'rule' }, ...learnerBlocks(one)]
    return [
      ...head,
      { kind: 'h1', text: t('export.summary') },
      {
        kind: 'p',
        text: t('export.line', { a: learners.filter(learner => learner.passed).length, b: learners.length, mean: meanOf(learners) }),
      },
      {
        kind: 'table',
        head: [t('learner'), t('marks'), t('result'), t('needs.head')],
        widths: [30, 12, 16, 42],
        rows: learners.map(learner => [learner.name, `${num(learner.percent)}%`, result(learner), learner.needs.join(', ') || '-']),
      },
      ...learners.flatMap((learner): Block[] => [{ kind: 'split' }, { kind: 'h1', text: learner.name }, ...learnerBlocks(learner)]),
    ]
  }

  const sheets = (): Sheet[] => {
    const tests = learners.flatMap(learner =>
      testsOf(learner).map(part => [
        learner.name,
        isJoined(module) ? (part.name ?? '') : `${part.stack ?? ''} · ${part.path ?? ''}`,
        statusWord(module, part.status),
        part.passed ?? '',
        part.failed ?? '',
        part.skipped ?? '',
        part.coverage ?? '',
      ]),
    )
    return [
      {
        name: t('export.summary'),
        header: true,
        filter: true,
        widths: [32, 16, 10, 12, 44, ...items.map(() => 11), 34, 26, 36, 12],
        rows: [
          [
            t('learner'),
            t('result'),
            `${t('marks')} %`,
            t('band'),
            t('needs.head'),
            ...items.map(item => `${item.title} (${num(item.marks)})`),
            t('project'),
            t('stack'),
            t('repo'),
            t('commit'),
          ],
          ...learners.map(learner => [
            { value: learner.name, style: 'bold' as const },
            result(learner),
            round(learner.percent),
            learner.band,
            learner.needs.join(', '),
            ...items.map(item => {
              const mark = markOf(module, learner, item.key)
              return figure(mark, mark.earned)
            }),
            projectTitle(module, learner.project),
            stacks(learner),
            learner.repo,
            learner.commit,
          ]),
        ],
      },
      {
        name: t('marks'),
        header: true,
        filter: true,
        widths: [32, 30, 16, 12, 10, 10, 10, 90],
        rows: [
          [t('learner'), t('item'), t('category'), t('result'), t('earned'), t('outof'), t('lost'), t('why')],
          ...learners.flatMap(learner =>
            items.map(item => {
              const mark = markOf(module, learner, item.key)
              return [
                learner.name,
                item.title,
                categoryOf(module, item.category).title,
                statusWord(module, mark.status),
                figure(mark, mark.earned),
                figure(mark, mark.marks),
                figure(mark, lostOf(mark)),
                reasonsOf(mark.detail).join('\n'),
              ]
            }),
          ),
        ],
      },
      ...(tests.length
        ? [
            {
              name: t('report.tests'),
              header: true,
              filter: true,
              widths: [32, 30, 12, 10, 10, 10, 13],
              rows: [
                [t('learner'), t('part'), t('result'), t('test.passed'), t('test.failed'), t('test.skipped'), `${t('coverage')} %`],
                ...tests,
              ],
            },
          ]
        : []),
    ]
  }
  const own = one?.id.replace(/^.*?--/, `${module.key}-`).replace(/-{2,}/g, '-')
  return { name: own ? `${own}-report` : `${module.key}-${learners.length}-reports`, title, blocks, sheets }
}
