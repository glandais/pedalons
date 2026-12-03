import { useEffect } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, useNavigate } from 'react-router-dom'

const mounts = vi.hoisted(() => ({ create: 0, edit: 0 }))

// The two pages are tested on their own: this is about which one the address picks, and whether
// the creation page is kept (not remounted) when the draft's address replaces its own
vi.mock('./CreateRidePage', () => ({
  CreateRidePage: ({
    ownedSlug,
    editorKey,
    onAddress,
  }: {
    ownedSlug?: string
    editorKey?: string
    onAddress?: (slug: string | undefined, key: string) => void
  }) => (
    <Create key={editorKey} ownedSlug={ownedSlug} editorKey={editorKey!} onAddress={onAddress} />
  ),
}))
vi.mock('./EditRidePage', () => ({
  EditRidePage: () => {
    useEffect(() => {
      mounts.edit++
    }, [])
    return <div data-testid="edit" />
  },
}))

function Create({
  ownedSlug,
  editorKey,
  onAddress,
}: {
  ownedSlug?: string
  editorKey: string
  onAddress?: (slug: string | undefined, key: string) => void
}) {
  const navigate = useNavigate()
  useEffect(() => {
    mounts.create++
  }, [])
  return (
    <div data-testid="create" data-owned={ownedSlug ?? ''}>
      <button
        onClick={() => {
          onAddress?.('sortie', editorKey)
          navigate('/rides/sortie/edit', { replace: true })
        }}
      >
        create
      </button>
      <button
        onClick={() => {
          onAddress?.('renamed', editorKey)
          navigate('/rides/renamed/edit', { replace: true })
        }}
      >
        rename
      </button>
      <button onClick={() => navigate('/rides/new?again=1')}>again</button>
      <button onClick={() => navigate('/elsewhere')}>leave</button>
      <button onClick={() => navigate('/rides/sortie/edit')}>back</button>
    </div>
  )
}

import { RideFormPage } from './RideFormPage'

function renderAt(path: string, withLoader = false) {
  const router = createMemoryRouter(
    [
      { path: '/rides/new', element: <RideFormPage /> },
      {
        path: '/rides/:rideSlug/edit',
        element: <RideFormPage />,
        // The edit route's loader (prefetch): a render happens between the push and the match
        loader: withLoader
          ? () => new Promise((resolve) => setTimeout(() => resolve(null), 20))
          : undefined,
      },
      { path: '/elsewhere', element: <div data-testid="elsewhere" /> },
    ],
    { initialEntries: [path] }
  )
  render(<RouterProvider router={router} />)
  return router
}

afterEach(() => {
  cleanup()
  mounts.create = 0
  mounts.edit = 0
})

describe('RideFormPage (WEB-266)', () => {
  it('opens the edit page on the address of a ride', () => {
    renderAt('/rides/sortie/edit')
    expect(screen.getByTestId('edit')).toBeTruthy()
    expect(screen.queryByTestId('create')).toBeNull()
  })

  it('keeps the creation page, not remounted, when the address becomes the draft it made', async () => {
    const router = renderAt('/rides/new')
    expect(mounts.create).toBe(1)
    await act(async () => fireEvent.click(screen.getByText('create')))
    expect(router.state.location.pathname).toBe('/rides/sortie/edit')
    expect(screen.getByTestId('create').getAttribute('data-owned')).toBe('sortie')
    expect(screen.queryByTestId('edit')).toBeNull()
    expect(mounts.create).toBe(1)
    expect(mounts.edit).toBe(0)
  })

  it('lets go of the draft once the address leaves it: the edit page, and a fresh creation', async () => {
    const router = renderAt('/rides/new')
    await act(async () => fireEvent.click(screen.getByText('create')))
    // Another creation, from a link: a new editor, not the draft's
    await act(async () => fireEvent.click(screen.getByText('again')))
    expect(router.state.location.pathname).toBe('/rides/new')
    expect(mounts.create).toBe(2)
    expect(screen.getByTestId('create').getAttribute('data-owned')).toBe('')
    // Back to the draft's address: it is an ordinary ride now
    await act(async () => fireEvent.click(screen.getByText('back')))
    expect(screen.getByTestId('edit')).toBeTruthy()
  })

  it('keeps the creation page mounted when the draft is renamed under a route with a loader', async () => {
    renderAt('/rides/new', true)
    await act(async () => fireEvent.click(screen.getByText('create')))
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(screen.getByTestId('create')).toBeTruthy()
    await act(async () => fireEvent.click(screen.getByText('rename')))
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(screen.getByTestId('create').getAttribute('data-owned')).toBe('renamed')
    expect(screen.queryByTestId('edit')).toBeNull()
    expect(mounts.create).toBe(1)
    expect(mounts.edit).toBe(0)
  })
})
