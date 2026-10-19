import { describe, expect, it } from 'vitest'
import { findDistanceKm, findMinutes, parseShare } from './share'

const skills = [
  { id: 'run', name: 'Running', definitionKey: 'running', archived: false },
  { id: 'gym', name: 'Gym', definitionKey: 'gym', archived: false },
  { id: 'pray', name: 'Prayer', definitionKey: 'prayer', archived: false },
  { id: 'bible', name: 'Scripture', definitionKey: 'scripture', archived: false },
  { id: 'book', name: 'Reading', definitionKey: 'reading', archived: false },
  { id: 'kite', name: 'Kite surfing', definitionKey: null, archived: false },
  { id: 'cali', name: 'Calisthenics', definitionKey: 'calisthenics', archived: false },
  { id: 'car', name: 'Car Mechanics', definitionKey: 'car-mechanics', archived: false },
  { id: 'lego', name: 'LEGO Building', definitionKey: 'lego-building', archived: false },
]

describe('reading shared text', () => {
  it('finds durations in the usual shapes, but not clock times', () => {
    expect(findMinutes('1h 20m workout')).toBe(80)
    expect(findMinutes('45 min of prayer')).toBe(45)
    // Seconds come through as a fraction of a minute, for skills timed to the second.
    expect(findMinutes('Moving time 1:02:33')).toBeCloseTo(62.55, 2)
    expect(findMinutes('5.2 km in 28:14')).toBeCloseTo(28.233, 2)
    expect(findMinutes('1.5 hours')).toBe(90)
    expect(findMinutes('Started at 07:30')).toBeUndefined()
  })

  it('finds distances in km, miles or metres', () => {
    expect(findDistanceKm('5.2 km')).toBe(5.2)
    expect(findDistanceKm('5,2 km')).toBe(5.2)
    expect(findDistanceKm('3.1 miles')).toBe(4.99)
    expect(findDistanceKm('Swam 1500 m')).toBe(1.5)
    expect(findDistanceKm('Rosary')).toBeUndefined()
  })

  it('guesses the skill, keeps the text as the note, and adds the link', () => {
    expect(
      parseShare(
        {
          title: 'Morning Run',
          text: 'I ran 5.2 km in 28:14 on Strava',
          url: 'https://strava.app.link/abc',
        },
        skills,
      ),
    ).toEqual({
      skillId: 'run',
      minutes: expect.closeTo(28.233, 2),
      distanceKm: 5.2,
      note: 'Morning Run · I ran 5.2 km in 28:14 on Strava https://strava.app.link/abc',
    })
  })

  it('prefers the more specific skill and your own skill names', () => {
    expect(parseShare({ text: 'Bible reading, chapter 3, 15 min' }, skills).skillId).toBe('bible')
    expect(parseShare({ text: 'Prayed the Rosary on Hallow' }, skills).skillId).toBe('pray')
    expect(parseShare({ text: 'Push day on LiftOff, 1h 10m' }, skills)).toMatchObject({
      skillId: 'gym',
      minutes: 70,
    })
    expect(parseShare({ text: 'Two hours of kite surfing' }, skills).skillId).toBe('kite')
  })

  it('recognises the newer skills', () => {
    expect(parseShare({ text: '3 sets of pull-ups, 25 min' }, skills).skillId).toBe('cali')
    expect(parseShare({ text: 'Changed the brakes on the Golf, 1h 30m' }, skills)).toMatchObject({
      skillId: 'car',
      minutes: 90,
    })
    expect(parseShare({ text: 'Finished the Technic Lamborghini' }, skills).skillId).toBe('lego')
  })

  it('leaves the skill open when nothing matches, and skips archived skills', () => {
    expect(parseShare({ text: 'Something good happened' }, skills).skillId).toBeUndefined()
    const archived = [{ ...skills[0]!, archived: true }]
    expect(parseShare({ text: 'Evening run 5 km' }, archived).skillId).toBeUndefined()
  })
})
