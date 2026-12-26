import { useEffect, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@mantine/core'

/**
 * What the cards must show before the button steps aside: under the header and the bar of the groups,
 * and far enough above the foot of the screen for the first card's « Rejoindre » to clear this one.
 */
const CARDS_IN_VIEW = '-133px 0px -140px 0px'

/**
 * « Choisir un groupe », stuck at the foot of a phone's screen on « Tous » (docs/LEDGER_*.md WEB-407):
 * the cards' « Rejoindre » are below the map and the instructions. It goes down to « Groupes » and
 * gives it the focus, the address unchanged: it is neither a view nor a filter, and Retour still leaves
 * the page. Hidden while the cards are on screen, its room kept so that the page's height never changes
 * under the finger.
 */
export function ChooseGroupBar({
  headingRef,
  cardsRef,
}: {
  headingRef: RefObject<HTMLElement | null>
  cardsRef: RefObject<HTMLElement | null>
}) {
  const { t } = useTranslation()
  const [cardsShown, setCardsShown] = useState(false)

  useEffect(() => {
    const cards = cardsRef.current
    if (!cards) return
    const observer = new IntersectionObserver(
      (entries) => setCardsShown(entries[entries.length - 1].isIntersecting),
      { rootMargin: CARDS_IN_VIEW }
    )
    observer.observe(cards)
    return () => observer.disconnect()
  }, [cardsRef])

  const goToGroups = () => {
    const heading = headingRef.current
    if (!heading) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    heading.focus({ preventScroll: true })
    heading.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <div
      className="group-join-bar"
      data-testid="choose-group-bar"
      style={{ visibility: cardsShown ? 'hidden' : undefined }}
    >
      <Button fullWidth onClick={goToGroups}>
        {t('rides.detail.groups.choose')}
      </Button>
    </div>
  )
}
