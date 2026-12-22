import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Icon } from '../../components/ui/Icon'
import { useI18n } from '../../i18n'
import {
  formatReference,
  getBookBySlug,
  getBookRouteSlug,
  getAdjacentReference,
  getLocalizedBookName,
  getVersion,
} from '../bible/catalog'
import { getReaderPath } from '../bible/readerPath'
import { relatedGuides } from '../topics/relatedGuides'
import { loadChapter } from '../bible/bibleRepository'
import { HomeHeader } from '../home/HomeHeader'
import { HomePassagePicker } from '../home/HomePassagePicker'
import { useReadingActions } from '../reading/ReadingProvider'
import { useSaved } from '../saved/SavedProvider'
import { useSettings } from '../settings/SettingsProvider'
import { CommentarySheet } from './CommentarySheet'
import { ReaderBottomNavigation } from './ReaderBottomNavigation'
import { ReaderSectionMenu } from './ReaderSectionMenu'
import { ReaderQuickSearch } from './ReaderQuickSearch'
import { copyVerse, createVerseShareData, createVerseShareUrl, shareVerse } from './shareVerse'
import { VerseActionsSheet } from './VerseActionsSheet'
import { useReaderImmersion } from './useReaderImmersion'
import { useReadingProgress } from './useReadingProgress'
import { useVerseActivation } from './useVerseActivation'
import { useVerseActionDiscovery } from './useVerseActionDiscovery'

const SettingsPopover = lazy(() => import('../settings/SettingsPopover').then((module) => ({ default: module.SettingsPopover })))

function getValidHeading(value) {
  const heading = String(value ?? '').replace(/\s+/g, ' ').trim()
  if (!heading || /^[,.:;)}\]]/u.test(heading)) return null
  return heading
}

function getChapterSubtitle(chapterData) {
  return chapterData.map((item) => getValidHeading(item.heading)).find(Boolean) ?? null
}

export default function ReaderPage() {
  const { book: rawBook, chapter: rawChapter, verse: rawVerse } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { locale, t } = useI18n()
  const { settings, updateSetting } = useSettings()
  const { setLastRead } = useReadingActions()
  const { isBookmarked, isHighlighted, retry: retrySaved, toggleBookmark, toggleHighlight } = useSaved()
  const [chapterResult, setChapterResult] = useState({ key: null, status: 'loading', data: [] })
  const [chapterRetry, setChapterRetry] = useState(0)
  const [activeDialog, setActiveDialog] = useState(null)
  const [isPassagePickerOpen, setIsPassagePickerOpen] = useState(false)
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false)
  const [actionFeedback, setActionFeedback] = useState('')
  const [attentionVerseKey, setAttentionVerseKey] = useState(null)
  const [selectedVerseOverride, setSelectedVerseOverride] = useState(null)
  const { isDiscovered: verseActionsDiscovered, dismissHint: dismissVerseHint } = useVerseActionDiscovery()
  const dialogTriggerRef = useRef(null)
  const dialogReturnFocusRef = useRef(null)
  const synchronizedSharedVersionRef = useRef(null)
  const passageBookTriggerRef = useRef(null)
  const chapterHeadingRef = useRef(null)
  const book = getBookBySlug(rawBook)
  const reference = useMemo(() => ({
    book: book?.id,
    chapter: Number(rawChapter),
    verse: rawVerse ? Number(rawVerse) : null,
  }), [book, rawChapter, rawVerse])
  const sharedVersionId = new URLSearchParams(location.search).get('v')
  const sharedVersion = sharedVersionId && getVersion(sharedVersionId).id === sharedVersionId
    ? getVersion(sharedVersionId)
    : null
  const version = sharedVersion ?? getVersion(settings.bibleVersion)
  const requestKey = `${version.id}:${reference.book}:${reference.chapter}`
  const routeKey = `${reference.book}:${reference.chapter}:${rawVerse ?? ''}`
  const requestedReturnTo = typeof location.state?.returnTo === 'string' ? location.state.returnTo : null
  const returnTo = requestedReturnTo && (
    requestedReturnTo.startsWith('/topics')
    || requestedReturnTo.startsWith('/fe-de-jesus')
    || requestedReturnTo.startsWith('/studies/la-fe-de-jesus')
  ) ? requestedReturnTo : null
  const returnLabel = returnTo && typeof location.state?.returnLabel === 'string'
    ? location.state.returnLabel
    : null
  const returnSource = returnTo && location.state?.returnSource === 'study' ? 'study' : 'topics'
  const attentionKey = location.state?.attentionVerse && rawVerse
    ? `${location.key}:${requestKey}:${rawVerse}`
    : null
  const selectedVerse = selectedVerseOverride?.routeKey === routeKey
    ? selectedVerseOverride.verse
    : (rawVerse ? Number(rawVerse) : null)
  const status = chapterResult.key === requestKey ? chapterResult.status : 'loading'
  const chapterData = chapterResult.key === requestKey ? chapterResult.data : []
  const selectedItem = chapterData.find((item) => item.verse === selectedVerse) ?? null
  const chapterSubtitle = getChapterSubtitle(chapterData)
  const guides = locale === 'es' && status === 'ready' ? relatedGuides(reference.book, reference.chapter) : []
  const chapterSubtitleVerse = chapterData.find((item) => getValidHeading(item.heading) === chapterSubtitle)?.verse
  useReadingProgress({
    chapterData,
    chapterKey: requestKey,
    enabled: status === 'ready',
    initialVerse: reference.verse,
    onProgress: ({ verse, progress: nextProgress }) => setLastRead({
      book: reference.book,
      chapter: reference.chapter,
      verse,
      progress: nextProgress,
    }),
  })
  const {
    isImmersive,
    onPointerDown,
    onPointerUp,
    revealChrome,
  } = useReaderImmersion({ chapterKey: requestKey, enabled: status === 'ready', isOverlayOpen: Boolean(activeDialog) || isPassagePickerOpen || isQuickSearchOpen })

  const handlePassagePickerOpenChange = useCallback((isOpen) => {
    if (isOpen) window.scrollTo({ top: window.scrollY, behavior: 'instant' })
    setIsPassagePickerOpen(isOpen)
    revealChrome(!isOpen)
  }, [revealChrome])

  const handleQuickSearchOpenChange = useCallback((isOpen) => {
    if (isOpen) window.scrollTo({ top: window.scrollY, behavior: 'instant' })
    setIsQuickSearchOpen(isOpen)
    revealChrome(!isOpen)
  }, [revealChrome])

  const verseActivation = useVerseActivation({ activationKey: routeKey, onActivate: openVerseActions })

  useEffect(() => {
    if (!sharedVersion) {
      synchronizedSharedVersionRef.current = null
      return
    }

    if (settings.bibleVersion === sharedVersion.id) {
      synchronizedSharedVersionRef.current = sharedVersion.id
      return
    }

    if (synchronizedSharedVersionRef.current !== sharedVersion.id) {
      updateSetting('bibleVersion', sharedVersion.id)
      return
    }

    if (settings.bibleVersion !== sharedVersion.id) {
      const search = new URLSearchParams(location.search)
      search.set('v', settings.bibleVersion)
      navigate(
        { pathname: location.pathname, search: search.toString() },
        { replace: true, state: location.state },
      )
    }
  }, [location.pathname, location.search, location.state, navigate, settings.bibleVersion, sharedVersion, updateSetting])

  useEffect(() => {
    if (!book || reference.chapter < 1 || reference.chapter > book.chapters) return undefined
    const controller = new AbortController()
    loadChapter({ versionId: version.id, bookId: reference.book, chapter: reference.chapter, signal: controller.signal })
      .then((data) => {
        setChapterResult({ key: requestKey, status: 'ready', data })
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setChapterResult({ key: requestKey, status: 'error', data: [] })
      })
    return () => controller.abort()
  }, [book, chapterRetry, reference, requestKey, version.id])

  useEffect(() => {
    if (status !== 'ready' || !rawVerse) return undefined
    const frame = window.requestAnimationFrame(() => {
      // A reader choosing another passage has already taken over navigation.
      // Do not move their active picker to the incoming deep-linked verse.
      if (document.activeElement?.closest('[data-reader-chrome]')) return
      const target = document.getElementById(`verse-${rawVerse}`)
      if (!target) return
      const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'center' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [rawVerse, requestKey, status])

  useEffect(() => {
    if (!attentionKey || status !== 'ready') return undefined

    let timeout
    const activationFrame = window.requestAnimationFrame(() => {
      setAttentionVerseKey(attentionKey)
      timeout = window.setTimeout(() => {
        setAttentionVerseKey((current) => current === attentionKey ? null : current)
      }, 2700)
    })

    return () => {
      window.cancelAnimationFrame(activationFrame)
      window.clearTimeout(timeout)
    }
  }, [attentionKey, status])

  useEffect(() => {
    if (!actionFeedback) return undefined
    const timeout = window.setTimeout(() => setActionFeedback(''), 3200)
    return () => window.clearTimeout(timeout)
  }, [actionFeedback])

  if (!book || reference.chapter < 1 || reference.chapter > book.chapters) return <Navigate replace to="/biblia" />
  if (rawBook !== getBookRouteSlug(book)) return <Navigate replace state={location.state} to={{
    pathname: getReaderPath(reference),
    search: location.search,
    hash: location.hash,
  }} />

  const selectedReference = {
    book: reference.book,
    chapter: reference.chapter,
    verse: selectedVerse ?? 1,
    version: version.id,
  }
  const selectedReferenceLabel = formatReference(selectedReference, locale)
  const previous = getAdjacentReference(reference, 'previous')
  const next = getAdjacentReference(reference, 'next')

  function closeDialog() {
    setActiveDialog(null)
    setSelectedVerseOverride(null)
    revealChrome(true)
  }

  function openDialog(name, event) {
    dialogTriggerRef.current = event.currentTarget
    dialogReturnFocusRef.current = event.detail === 0 ? event.currentTarget : null
    revealChrome(false)
    setActiveDialog(name)
  }

  function openPassagePicker() {
    revealChrome(false)
    const trigger = passageBookTriggerRef.current
    trigger?.scrollIntoView({ block: 'center', behavior: 'instant' })
    trigger?.focus({ preventScroll: true })
    if (trigger && trigger.getAttribute('aria-expanded') !== 'true') trigger.click()
  }

  function openVerseActions(event, verse) {
    dismissVerseHint()
    dialogTriggerRef.current = event.currentTarget
    dialogReturnFocusRef.current = event.detail === 0 ? event.currentTarget : null
    revealChrome(false)
    setSelectedVerseOverride({ routeKey, verse })
    setActiveDialog('actions')
  }

  function handleBack() {
    const appHistoryIndex = window.history.state?.idx
    if (returnTo) navigate(returnTo, { replace: true })
    else if (typeof appHistoryIndex === 'number' && appHistoryIndex > 0) navigate(-1)
    else navigate('/biblia', { replace: true })
  }

  function move(direction) {
    const adjacent = direction === 'next' ? next : previous
    if (adjacent) {
      closeDialog()
      navigate(getReaderPath(adjacent), {
        state: returnTo ? { returnLabel, returnSource, returnTo } : undefined,
      })
    }
  }

  function goToChapterStart() {
    revealChrome(false)
    chapterHeadingRef.current?.focus({ preventScroll: true })
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, left: 0, behavior: reducedMotion ? 'instant' : 'smooth' })
  }

  function goToChapter(bookId, chapter, verse = null) {
    closeDialog()
    navigate(getReaderPath({ book: bookId, chapter, verse }), {
      state: returnTo || verse ? {
        ...(verse ? { attentionVerse: true } : {}),
        ...(returnTo ? { returnLabel, returnSource, returnTo } : {}),
      } : undefined,
    })
  }

  async function handleToggleBookmark() {
    const saved = await toggleBookmark(selectedReference)
    setActionFeedback(t(saved ? 'reader.bookmarkAdded' : 'reader.bookmarkRemoved'))
  }

  async function handleToggleHighlight() {
    const highlighted = await toggleHighlight(selectedReference)
    setActionFeedback(t(highlighted ? 'reader.highlightAdded' : 'reader.highlightRemoved'))
  }

  async function handleShare() {
    const data = createVerseShareData({
      reference: selectedReferenceLabel,
      text: selectedItem?.text ?? '',
      url: createVerseShareUrl({
        book: reference.book,
        chapter: reference.chapter,
        locale,
        origin: window.location.origin,
        verse: selectedReference.verse,
        versionId: version.id,
      }),
      version: version.short,
    })
    const result = await shareVerse(data)
    if (result === 'shared') setActionFeedback(t('reader.shared'))
    if (result === 'copied') setActionFeedback(t('reader.copied'))
    if (result === 'unavailable') setActionFeedback(t('reader.shareUnavailable'))
    return result
  }

  async function handleCopy() {
    const result = await copyVerse({
      reference: selectedReferenceLabel,
      text: selectedItem?.text ?? '',
      version: version.short,
    })
    setActionFeedback(t(result === 'copied' ? 'reader.copied' : 'reader.copyUnavailable'))
    return result
  }

  function openCommentary() {
    setActiveDialog('commentary')
  }

  return (
    <div className={`reader-page reader-page--${settings.fontFamily} reader-page--${settings.readerLineHeight}${isImmersive ? ' reader-page--immersive' : ''}`} onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
      <div className="reader-header" data-reader-chrome>
        <div className="reader-header__bar">
          <HomeHeader
            variant="reader"
            readerMenu={{
              isOpen: activeDialog === 'sections',
              onOpen: (event) => openDialog('sections', event),
            }}
          />
        </div>
      </div>
      <div className="reader-header__passage-band" data-reader-chrome>
        <div className="reader-header__passage" data-testid="reader-passage-row">
          <button aria-label={t(returnTo ? (returnSource === 'study' ? 'reader.backToStudy' : 'reader.backToTopics') : 'common.back')} className="reader-header__back" onClick={handleBack} title={returnTo ? t(returnSource === 'study' ? 'reader.backToStudy' : 'reader.backToTopics') : undefined} type="button">
            <Icon name="arrowLeft" size={20} /><span>{t('common.back')}</span>
          </button>
          <div className="reader-header__reading-tools">
            <HomePassagePicker
              compact
              key={`${reference.book}:${reference.chapter}`}
              bookTriggerRef={passageBookTriggerRef}
              currentBookId={reference.book}
              currentChapter={reference.chapter}
              onGoToChapter={goToChapter}
              onOpenChange={handlePassagePickerOpenChange}
            />
            <ReaderQuickSearch key={`search:${routeKey}`} currentBookId={reference.book} currentChapter={reference.chapter} onGoToChapter={goToChapter} onOpenChange={handleQuickSearchOpenChange} />
          </div>
        </div>
      </div>

      <article className="reader-content" aria-busy={status === 'loading'}>
        <header className="reader-chapter-heading">
          <h1 ref={chapterHeadingRef} tabIndex={-1}>{getLocalizedBookName(book, locale)}</h1>
          <p className="reader-chapter-number">{t('common.chapter')} {reference.chapter}</p>
        </header>
        {chapterSubtitle && <p className="reader-chapter-subtitle">{chapterSubtitle}</p>}
        {status === 'ready' && !verseActionsDiscovered && (
          <aside className="reader-action-hint" data-testid="reader-action-hint">
            <p><span className="reader-action-hint__mouse">{t('reader.verseHintMouse')}</span><span className="reader-action-hint__touch">{t('reader.verseHintTouch')}</span></p>
            <button aria-label={t('reader.dismissVerseHint')} onClick={dismissVerseHint} type="button"><Icon name="close" size={16} /></button>
          </aside>
        )}
        {status === 'loading' && <div className="reader-skeleton"><i /><i /><i /><i /><i /></div>}
        {status === 'error' && (
          <div className="reader-error">
            <p>{t('reader.loadError')}</p>
            <div className="reader-error__actions">
              <button className="button button--compact" onClick={() => { setChapterResult({ key: requestKey, status: 'loading', data: [] }); setChapterRetry((value) => value + 1) }} type="button">{t('reader.retry')}</button>
              <Link to="/biblia">{t('common.back')}</Link>
            </div>
          </div>
        )}
        {status === 'ready' && chapterData.map((item) => {
          const isActionSelection = activeDialog === 'actions' && selectedVerse === item.verse
          const isAttentionPulsing = Boolean(attentionKey) && attentionVerseKey === attentionKey && item.verse === Number(rawVerse)
          const isVerseHighlighted = isHighlighted({ book: reference.book, chapter: reference.chapter, verse: item.verse, version: version.id })
          const heading = getValidHeading(item.heading)
          return (
            <section className="verse-block" key={item.verse}>
              {heading && item.verse !== chapterSubtitleVerse && <h2>{heading}</h2>}
              <div
                {...verseActivation}
                aria-haspopup="dialog"
                aria-pressed={isActionSelection}
                className={`verse${isActionSelection ? ' is-selected' : ''}${isAttentionPulsing ? ' is-attention-pulsing' : ''}${isVerseHighlighted ? ' is-highlighted' : ''}`}
                data-verse-number={item.verse}
                id={`verse-${item.verse}`}
                onClick={(event) => verseActivation.onClick(event, item.verse)}
                onKeyDown={(event) => verseActivation.onKeyDown(event, item.verse)}
                role="button"
                tabIndex={0}
              >
                <sup>{item.verse}</sup><span>{item.text}</span>
              </div>
            </section>
          )
        })}
      </article>

      {actionFeedback && <p aria-live="polite" className="reader-action-feedback" role="status">{actionFeedback}</p>}

      <nav className="chapter-pager" aria-label={t('reader.quickNavigation')}>
        <button aria-label={previous ? t('reader.previousDestination', { reference: formatReference(previous, locale) }) : t('common.previous')} disabled={!previous} onClick={() => move('previous')} type="button">
          <Icon name="arrowLeft" size={18} />
          <span className="chapter-pager__destination">{previous ? t('reader.previousDestination', { reference: formatReference(previous, locale) }) : t('common.previous')}</span>
          <span aria-hidden="true" className="chapter-pager__compact-label">{t('common.previous')}</span>
        </button>
        <button aria-label={t('reader.goToChapterStart')} className="chapter-pager__start" onClick={goToChapterStart} type="button">
          <Icon name="arrowUp" size={18} />
          <span>{t('reader.chapterStart')}</span>
        </button>
        <button aria-label={next ? t('reader.nextDestination', { reference: formatReference(next, locale) }) : t('common.next')} disabled={!next} onClick={() => move('next')} type="button">
          <span className="chapter-pager__destination">{next ? t('reader.nextDestination', { reference: formatReference(next, locale) }) : t('common.next')}</span>
          <span aria-hidden="true" className="chapter-pager__compact-label">{t('common.next')}</span>
          <Icon name="arrowRight" size={18} />
        </button>
      </nav>
      {version.id === 'nbla' && status === 'ready' && (
        <footer className="reader-guides" lang="en">
          <small>Scripture taken from Nueva Biblia de las Américas (NBLA), Copyright © 2005 by The Lockman Foundation. Used by permission. <a href="https://www.nuevabiblia.com/" rel="noreferrer" target="_blank">www.NuevaBiblia.com</a></small>
        </footer>
      )}
      {guides.length > 0 && (
        <nav className="reader-guides" aria-label="Guías de lectura relacionadas">
          <h2>Para seguir estudiando</h2>
          <ul>{guides.map(guide => <li key={guide.path}><Link to={guide.path}>{guide.title}</Link></li>)}</ul>
        </nav>
      )}
      <ReaderBottomNavigation
        bibleIsOpen={isPassagePickerOpen}
        onOpenBible={openPassagePicker}
      />

      {activeDialog === 'actions' && selectedItem && (
        <VerseActionsSheet
          isBookmarked={isBookmarked(selectedReference)}
          isHighlighted={isHighlighted(selectedReference)}
          isOpen
          onClose={closeDialog}
          onCopy={handleCopy}
          onOpenCommentary={openCommentary}
          onRetrySaved={retrySaved}
          onShare={handleShare}
          onToggleBookmark={handleToggleBookmark}
          onToggleHighlight={handleToggleHighlight}
          reference={selectedReferenceLabel}
          returnFocusRef={dialogReturnFocusRef}
        />
      )}
      {activeDialog === 'commentary' && selectedItem && (
        <CommentarySheet
          bookId={reference.book}
          chapter={reference.chapter}
          isOpen
          onClose={closeDialog}
          onBack={() => setActiveDialog('actions')}
          reference={selectedReferenceLabel}
          returnFocusRef={dialogReturnFocusRef}
          verse={selectedReference.verse}
        />
      )}
      {activeDialog === 'settings' && (
        <Suspense fallback={null}>
          <SettingsPopover
            anchorRef={dialogTriggerRef}
            isOpen
            onClose={closeDialog}
            onBack={() => setActiveDialog('sections')}
            returnFocusRef={dialogReturnFocusRef}
          />
        </Suspense>
      )}
      {activeDialog === 'sections' && (
        <ReaderSectionMenu
          anchorRef={dialogTriggerRef}
          isOpen
          onClose={closeDialog}
          onOpenSettings={() => setActiveDialog('settings')}
          returnFocusRef={dialogReturnFocusRef}
        />
      )}
    </div>
  )
}
