/** Shared open state for the Credits modal (nav + footer). */
export function useCredits() {
  const open = useState('credits-open', () => false)

  function showCredits() {
    open.value = true
  }

  function hideCredits() {
    open.value = false
  }

  return { open, showCredits, hideCredits }
}
