// People who hold a POSITION. When one dies, someone else takes the position, and the world goes on:
// the ledger is still kept, the steward still takes your pill, the school still teaches. The successor
// takes the same npc id (so every scene names whoever holds it now); the dead keep their own record.
export interface Successor { name: string; sex: 'male' | 'female'; age: number; trait: string; note: string }
export interface RoleDef { title: string; original: string; successors: Successor[] }
export const ROLES: Record<string, RoleDef> = {
  mao: { title: 'the ledger-keeper', original: 'Old Mao', successors: [
    { name: 'Clerk Wen', sex: 'male', age: 40, trait: 'exact', note: 'Old Mao\'s clerk for twenty years. He reads your page in Old Mao\'s voice, without the smile.' },
    { name: 'Ledger-Keeper Zhu', sex: 'female', age: 55, trait: 'patient', note: 'She came from the buyers\' gallery. She counts faster than Old Mao ever did.' }] },
  fan: { title: 'the steward', original: 'Steward Fan', successors: [
    { name: 'Steward Hu', sex: 'male', age: 50, trait: 'greedy', note: 'Steward Fan\'s nephew. He took the office and the drawer and the habit of short pills.' },
    { name: 'Steward Lai', sex: 'female', age: 47, trait: 'cold', note: 'Nobody knows where she came from. The pills are never short now. The beatings are longer.' }] },
  yan: { title: 'the furnace master', original: 'Furnace Master Yan', successors: [
    { name: 'Furnace Master Lou', sex: 'male', age: 90, trait: 'cold', note: 'Furnace Master Yan\'s rival for forty years. He changed every recipe in the first month.' },
    { name: 'Furnace Master Tie Rong', sex: 'female', age: 70, trait: 'proud', note: 'A Tie clan elder. The clan bought the post.' }] },
  bao: { title: 'the buyer', original: 'Master Bao', successors: [
    { name: 'Master Qian', sex: 'male', age: 80, trait: 'greedy', note: 'Thinner than Master Bao, and greedier. He uses a bigger abacus.' }] },
  gu: { title: 'the mistress of the house', original: 'Madam Gu', successors: [
    { name: 'Young Madam Gu', sex: 'female', age: 40, trait: 'smiling', note: 'Madam Gu\'s daughter. Everyone had forgotten she existed. She keeps the same rule and the same smile.' },
    { name: 'Madam Shen', sex: 'female', age: 66, trait: 'smiling', note: 'Sent from the house in the capital. She has a new rule: two prices for everything.' }] },
  nine: { title: 'the puppet-maker', original: 'Uncle Nine', successors: [
    { name: 'Silent Pei', sex: 'male', age: 35, trait: 'silent', note: 'Uncle Nine\'s apprentice. He finished his master\'s last puppet. Nobody asks what it was made from.' }] },
  wu: { title: 'the soul nun', original: 'Sister Wu', successors: [
    { name: 'Sister Lan', sex: 'female', age: 45, trait: 'serene', note: 'She took Sister Wu\'s bell and Sister Wu\'s voice. She remembers every confession Sister Wu ever heard.' },
    { name: 'Brother Ce', sex: 'male', age: 70, trait: 'gentle', note: 'He was in the lower hall for forty years. He smiles at everyone, always.' }] },
  kong: { title: 'the sweeper', original: 'Brother Kong', successors: [
    { name: 'Brother Mo', sex: 'male', age: 30, trait: 'gentle', note: 'A young monk with all his fingers. He hums the same four notes Brother Kong did, slightly wrong.' }] },
  elder: { title: 'the elder of the mountain', original: 'Elder Qiu', successors: [
    { name: 'Elder Shi', sex: 'female', age: 160, trait: 'cold', note: 'Elder Qiu\'s rival on the inner peaks. She has his hall now, and his firewood.' }] },
  boxer: { title: 'the boxing teacher', original: 'Iron Arm Gao', successors: [
    { name: 'Hu Shan', sex: 'male', age: 30, trait: 'blunt', note: 'Iron Arm Gao\'s best student. He teaches the same forms in the same market, and charges the same five copper.' },
    { name: 'Second Hu', sex: 'male', age: 22, trait: 'blunt', note: 'Hu Shan\'s younger brother. He is not as good, and knows it.' }] },
  chiyang: { title: 'the brander', original: 'Captain Chi Yang', successors: [
    { name: 'Captain Ma Rong', sex: 'male', age: 45, trait: 'cruel', note: 'He brands deeper, and smiles while he does it.' }] },
  pang: { title: 'the drill sergeant', original: 'Sergeant Pang', successors: [
    { name: 'Sergeant Xu', sex: 'female', age: 38, trait: 'blunt', note: 'Sergeant Pang\'s best student. She uses his iron bowl.' }] },
  he: { title: 'the refiner', original: 'Refiner He', successors: [
    { name: 'Refiner Mei', sex: 'female', age: 50, trait: 'smiling', note: 'Refiner He refined herself, at the end, and Refiner Mei finished the work. Refiner He still sweeps the workshop.' }] },
  kulou: { title: 'the master of the Court', original: 'Old Kulou', successors: [
    { name: 'Master Bai Gu', sex: 'male', age: 300, trait: 'cold', note: 'Nobody saw him arrive. He has Old Kulou\'s chair, and Old Kulou standing behind it.' }] },
  wei: { title: 'the steward of the Nines', original: 'Steward Wei', successors: [
    { name: 'Steward Rong', sex: 'female', age: 60, trait: 'cold', note: 'She never learns any Nine\'s name. She says it saves time.' }] },
  teacher: { title: 'the village teacher', original: 'Teacher Cen', successors: [
    { name: 'Teacher Ji', sex: 'male', age: 28, trait: 'strict', note: 'Young, from the county, strict. He does not drink, and nobody likes him for it.' },
    { name: 'Teacher Ning', sex: 'female', age: 50, trait: 'patient', note: 'A widow who reads. The headman pays her half what he paid the men.' }] },
};
