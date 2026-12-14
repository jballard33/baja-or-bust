const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v))

export const PROTEINS = [
  { id: 'fish', name: 'Mahi-Mahi', tag: 'Crispy Baja fillet', rate: 0.145, energy: 0, bonus: 0, color: '#f3d7aa' },
  { id: 'shrimp', name: 'Wild Baja Shrimp', tag: 'Fast flash-sear · +25 pts', rate: 0.195, energy: 6, bonus: 25, color: '#ff8954' },
  { id: 'asada', name: 'Carne Asada', tag: 'High heat · +12 energy', rate: 0.165, energy: 12, bonus: 15, color: '#8f3f2a' },
]

export const SIDES = [
  { id: 'slaw', name: 'Mango Cabbage Slaw', tag: 'Crisp pairing w/ seafood', sweetBonus: 0, energy: 4, color: '#f7a531' },
  { id: 'jalapeno', name: 'Charred Jalapeño', tag: 'Smoky heat · +15 pts', sweetBonus: 0, energy: 4, color: '#4fa83c' },
  { id: 'garlic', name: 'Garlic Butter', tag: 'Wider golden sear zone', sweetBonus: 0.1, energy: 6, color: '#ffe58c' },
]

export const FINISHES = [
  { id: 'crema', name: 'Key Lime & Crema', tag: 'Classic coastal balance', energy: 4, bonus: 10, sauce: '#fff4cf' },
  { id: 'macha', name: 'Salsa Macha', tag: 'Chile oil kick · +8 energy', energy: 8, bonus: 20, sauce: '#d93818' },
  { id: 'avocado', name: 'Smashed Avocado', tag: 'Rich camp recovery · +10 energy', energy: 10, bonus: 12, sauce: '#7bc44c' },
]

// Pure helper: resolve custom 3-ingredient Baja dish name, synergy bonus & road buff.
export function craftDish(proteinId = 'fish', sideId = 'slaw', finishId = 'crema') {
  const protein = PROTEINS.find((p) => p.id === proteinId) || PROTEINS[0]
  const side = SIDES.find((s) => s.id === sideId) || SIDES[0]
  const finish = FINISHES.find((f) => f.id === finishId) || FINISHES[0]

  let title = `${protein.name} Skillet Tacos`
  let synergy = 0
  let note = 'Solid coastal camp meal'

  if (protein.id === 'fish' && side.id === 'slaw' && finish.id === 'crema') {
    title = 'Ensenada Classic Fish Tacos'
    synergy = 35
    note = 'Iconic Baja pairing · +35 synergy'
  } else if (protein.id === 'shrimp' && side.id === 'garlic' && finish.id === 'macha') {
    title = 'Scorpion Bay Garlic Shrimp'
    synergy = 40
    note = 'Sizzling chile-garlic synergy · +40 pts'
  } else if (protein.id === 'asada' && side.id === 'jalapeno' && finish.id === 'avocado') {
    title = 'Todos Santos Sunset Asada'
    synergy = 40
    note = 'Overlander favorite · +40 pts'
  } else if ((protein.id === 'fish' || protein.id === 'shrimp') && side.id === 'slaw') {
    title = protein.id === 'shrimp' ? 'Punta Baja Mango Shrimp' : 'Pacific Point Fish Tacos'
    synergy = 25
    note = 'Bright seafood & mango slaw · +25 synergy'
  } else if (protein.id === 'asada' && (side.id === 'jalapeno' || finish.id === 'macha')) {
    title = 'Sierra Fire Carne Asada'
    synergy = 25
    note = 'Smoky sierra heat · +25 synergy'
  } else if (side.id === 'garlic') {
    title = `Garlic-Basted ${protein.name}`
    synergy = 18
    note = 'Rich garlic butter baste · +18 synergy'
  } else if (finish.id === 'avocado') {
    title = `Baja Coast ${protein.name}`
    synergy = 15
    note = 'Creamy Baja avocado finish · +15 synergy'
  }

  const energyBonus = protein.energy + side.energy + finish.energy
  const bonusPoints = protein.bonus + finish.bonus + synergy
  return { protein, side, finish, title, synergy, note, energyBonus, bonusPoints }
}

// Pure helper: score a completed cookout from item sear levels (0..1.5 per side).
export function scoreCookout(items, dish, upgraded = false) {
  const sweetMin = 0.62
  const sweetMax = 1.08 + (dish?.side?.sweetBonus || 0) + (upgraded ? 0.08 : 0)
  let sideSum = 0
  let perfectSides = 0
  let burntSides = 0
  for (const it of items) {
    for (const v of [it.sideA, it.sideB]) {
      if (v >= sweetMin && v <= sweetMax) {
        sideSum += 1
        perfectSides++
      } else if (v < sweetMin) {
        sideSum += clamp(v / sweetMin) * 0.72
      } else {
        burntSides++
        sideSum += clamp(1 - (v - sweetMax) * 1.45, 0.15, 0.9)
      }
    }
  }
  const avg = items.length ? sideSum / (items.length * 2) : 0
  const quality = Math.round(clamp(avg * 92 + (dish?.synergy || 0) * 0.32, 20, 100))
  const score = Math.round(quality * 2.7 + (dish?.bonusPoints || 0))
  return { score, quality, perfectSides, burntSides }
}
