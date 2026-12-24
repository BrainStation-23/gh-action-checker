// What stands in for a page until it is there: its own shape, and on the first visit the bars around it too, each where
// the real one will be.
import { cssOf } from '@/app/routes'
import { Missing, SHAPES } from '@/components/shapes'
import { JoinedShape, pageOf, PhoneBarShape, StepsShape, TopShape } from '@/components/shapes/bar'
import { Ink } from '@/components/ui/bones'
import { useRoute } from '@/lib/router'

export function Bones({ first = false }: { first?: boolean }) {
  const { path } = useRoute()
  const page = pageOf(path)
  const Shape = SHAPES[page] ?? Missing
  return (
    <>
      {first && <TopShape page={page} />}
      {first ? <StepsShape page={page} /> : <JoinedShape page={page} />}
      <div className="page-css bones" data-css={cssOf(path)} inert>
        <Shape />
        <Ink name="page" />
      </div>
      {first && <PhoneBarShape page={page} />}
    </>
  )
}
