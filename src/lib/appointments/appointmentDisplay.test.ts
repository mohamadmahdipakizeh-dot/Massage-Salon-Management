import { describe, expect, it } from 'vitest'
import { formatDuration, getTimeRangeText } from './appointmentDisplay'

describe('formatDuration', () => {
  it('writes minutes under one hour', () => {
    expect(formatDuration(1)).toBe('1 دقیقه')
    expect(formatDuration(30)).toBe('30 دقیقه')
    expect(formatDuration(45)).toBe('45 دقیقه')
    expect(formatDuration(59)).toBe('59 دقیقه')
  })

  it('writes whole hours', () => {
    expect(formatDuration(60)).toBe('1 ساعت')
    expect(formatDuration(120)).toBe('2 ساعت')
    expect(formatDuration(1440)).toBe('24 ساعت')
  })

  it('writes half hours as a decimal', () => {
    expect(formatDuration(90)).toBe('1.5 ساعت')
    expect(formatDuration(150)).toBe('2.5 ساعت')
  })

  it('writes other values as hours and minutes', () => {
    expect(formatDuration(75)).toBe('1 ساعت و 15 دقیقه')
    expect(formatDuration(100)).toBe('1 ساعت و 40 دقیقه')
  })

  it('rejects values that are not whole minutes of at least 1', () => {
    expect(() => formatDuration(0)).toThrow(RangeError)
    expect(() => formatDuration(-5)).toThrow(RangeError)
    expect(() => formatDuration(1.5)).toThrow(RangeError)
    expect(() => formatDuration(Number.NaN)).toThrow(RangeError)
  })
})

describe('getTimeRangeText', () => {
  it('gives the start and end of a normal appointment', () => {
    expect(getTimeRangeText(540, 60)).toEqual({
      start: '09:00',
      end: '10:00',
      endsNextDay: false,
    })
    expect(getTimeRangeText(660, 90)).toEqual({
      start: '11:00',
      end: '12:30',
      endsNextDay: false,
    })
  })

  it('marks an appointment that ends the next day', () => {
    expect(getTimeRangeText(1410, 120)).toEqual({
      start: '23:30',
      end: '01:30',
      endsNextDay: true,
    })
  })

  it('treats an end exactly at midnight as the next day', () => {
    expect(getTimeRangeText(1380, 60)).toEqual({
      start: '23:00',
      end: '00:00',
      endsNextDay: true,
    })
  })

  it('does not mark an end just before midnight', () => {
    expect(getTimeRangeText(1380, 59).endsNextDay).toBe(false)
    expect(getTimeRangeText(1380, 59).end).toBe('23:59')
  })
})
