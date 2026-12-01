import React from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import MainPage from './MainPage'

test('uses completed missions for totals and counts every successful core landing', () => {
  const first = {
    id: 'first', name: 'Falcon Heavy | First mission', date_utc: '2019-04-11T22:35:00Z',
    rocketModel: 'Falcon Heavy', launchOutcome: 'success',
    cores: [{ core: 'B1052', landing_success: true }, { core: 'B1053', landing_success: true }]
  }
  const latest = {
    id: 'latest', name: 'Falcon 9 | Last mission', date_utc: '2020-01-01T00:01:00Z',
    rocketModel: 'Falcon 9', launchOutcome: 'unknown', cores: [{ core: 'B1000' }]
  }
  const next = {
    id: 'next', name: 'Falcon 9 | Planned mission', date_utc: '2019-12-30T00:00:00Z',
    rocketModel: 'Falcon 9', upcoming: true
  }
  render(<MemoryRouter><MainPage launches={[latest, next, first, first]} loadState="ready" /></MemoryRouter>)

  const metrics = screen.getByLabelText('Launch statistics')
  const number = label => within(metrics).getByText(label).nextElementSibling.textContent
  expect(number('Total launches')).toBe('2')
  expect(number('Successful launches')).toBe('1')
  expect(number('Successful landings')).toBe('2')
  expect(screen.getByRole('link', { name: 'Last mission' })).toHaveAttribute('href', '/launch/latest')
  expect(screen.getByRole('link', { name: 'Planned mission' })).toHaveAttribute('href', '/launch/next')
  const lastCard = screen.getByRole('heading', { name: 'Latest launch' }).closest('article')
  expect(within(lastCard).getByText('Landing result').nextElementSibling).toHaveTextContent('Unknown')
})

test('the SpaceX calendar shows rocket and launch site alongside the mission detail link', () => {
  const flight = {
    id: 'flight-one', name: 'Test payload', date_utc: '2024-02-29T04:00:00Z',
    rocketModel: 'Falcon 9 Block 5', launchSite: 'SLC-40', launchOutcome: 'success', cores: []
  }
  render(<MemoryRouter><MainPage launches={[flight]} loadState="ready" /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: /Feb 29, 2024 UTC/ }))
  const records = within(screen.getByRole('list', { name: 'Launches on this day' }))
  expect(records.getByRole('link', { name: 'Test payload' })).toHaveAttribute('href', '/launch/flight-one')
  for (const value of ['Falcon 9 Block 5', 'SLC-40', 'Success']) expect(records.getByText(value)).toBeInTheDocument()
})

test('the Summary grid opens the new UTC year at midnight even before its first launch', () => {
  jest.useFakeTimers('modern')
  jest.setSystemTime(Date.parse('2024-12-31T23:59:59Z'))
  const flight = { id: 'prior', name: 'Prior launch', date_utc: '2024-06-20T00:00:00Z', cores: [] }
  const view = render(<MemoryRouter><MainPage launches={[flight]} loadState="ready" /></MemoryRouter>)
  try {
    expect(screen.queryByRole('region', { name: '2025' })).toBeNull()
    act(() => { jest.advanceTimersByTime(1000) })
    const current = screen.getByRole('region', { name: '2025' })
    expect(within(current).getByText('0 launches')).toBeInTheDocument()
    expect(current.querySelectorAll('.launch-calendar-track')).toHaveLength(1)
    expect(current.querySelector('.launch-calendar-grid').style.getPropertyValue('--launch-calendar-weeks')).toBe('1')
    expect(within(current).queryByText('Feb')).toBeNull()
    expect(within(screen.getByRole('region', { name: '2024' })).getByText('Dec')).toBeInTheDocument()
  } finally {
    view.unmount()
    jest.useRealTimers()
  }
})
