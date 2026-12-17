/**
 * @file skins.js
 * @description نظام الجلود (Skins) - شراء، تجهيز، معاينة، عملة
 */

import skinsData from '../data/skins.json';

/** مخزن البيانات المحلي */
const STORAGE_KEY = 'king_territory_skins';

/** العملة الافتراضية */
let coins = skinsData.startingCoins;

/** الجلود المجهزة حالياً */
const equipped = {
  body: 'body_default',
  pattern: 'pattern_none',
  eyes: 'eyes_default',
  trail: 'trail_default',
  death: 'death_default'
};

/** حالة فتح الجلود */
const unlocked = new Set();

/** إحصائيات اللاعب لفتح الجلود */
const stats = {
  totalArea: 0,
  totalKills: 0,
  totalGames: 0,
  totalWins: 0,
  totalTime: 0,
  totalDeaths: 0
};

/** مستمعو التغيير */
const listeners = new Set();

/**
 * تهيئة النظام من التخزين المحلي
 */
function loadFromStorage() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const data = JSON.parse(stored);
      if (data.coins !== undefined) coins = data.coins;
      if (data.equipped) Object.assign(equipped, data.equipped);
      if (data.unlocked) {
        unlocked.clear();
        data.unlocked.forEach(id => unlocked.add(id));
      }
      if (data.stats) Object.assign(stats, data.stats);
    }
  } catch (e) {
    console.warn('Failed to load skins data:', e);
  }
  
  // ضمان فتح الجلود الافتراضية
  skinsData.skins.filter(s => s.unlocked).forEach(s => unlocked.add(s.id));
}

/**
 * حفظ في التخزين المحلي
 */
function saveToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      coins,
      equipped: { ...equipped },
      unlocked: [...unlocked],
      stats
    }));
  } catch (e) {
    console.warn('Failed to save skins data:', e);
  }
}

/**
 * إعلام المستمعين بالتغيير
 */
function notify() {
  listeners.forEach(cb => cb());
}

/**
 * الحصول على جلد بالمعرف
 * @param {string} id
 * @returns {Object|null}
 */
function getSkin(id) {
  return skinsData.skins.find(s => s.id === id) || null;
}

/**
 * الحصول على جميع جلود فئة معينة
 * @param {string} category
 * @returns {Array}
 */
function getSkinsByCategory(category) {
  return skinsData.skins.filter(s => s.category === category);
}

/**
 * التحقق من فتح جلد
 * @param {string} id
 * @returns {boolean}
 */
function isUnlocked(id) {
  return unlocked.has(id);
}

/**
 * فتح جلد
 * @param {string} id
 * @returns {boolean} نجاح
 */
function unlockSkin(id) {
  const skin = getSkin(id);
  if (!skin) return false;
  
  unlocked.add(id);
  saveToStorage();
  notify();
  return true;
}

/**
 * شراء جلد
 * @param {string} id
 * @returns {boolean} نجاح
 */
function buySkin(id) {
  const skin = getSkin(id);
  if (!skin) return false;
  if (unlocked.has(id)) return false;
  if (coins < skin.price) return false;
  
  coins -= skin.price;
  unlocked.add(id);
  
  // تجهيز تلقائي إذا كان أول جلد في الفئة
  const currentEquipped = equipped[skin.category];
  const currentSkin = getSkin(currentEquipped);
  if (!currentSkin || currentSkin.price === 0) {
    equipSkin(id);
  }
  
  saveToStorage();
  notify();
  return true;
}

/**
 * شراء حزمة
 * @param {string} bundleId
 * @returns {boolean} نجاح
 */
function buyBundle(bundleId) {
  const bundle = skinsData.bundles.find(b => b.id === bundleId);
  if (!bundle) return false;
  
  const discountedPrice = getBundlePrice(bundleId);
  if (discountedPrice <= 0) return false; // everything already owned
  
  if (coins < discountedPrice) return false;
  
  coins -= discountedPrice;
  bundle.skins.forEach(id => unlocked.add(id));
  
  saveToStorage();
  notify();
  return true;
}

/**
 * سعر الحزمة بعد الخصم — يُحسب فقط للجلود غير المملوكة
 * @param {string} bundleId
 * @returns {number}
 */
function getBundlePrice(bundleId) {
  const bundle = skinsData.bundles.find(b => b.id === bundleId);
  if (!bundle) return 0;
  const total = bundle.skins.reduce((sum, id) => {
    const skin = getSkin(id);
    return sum + (skin && !unlocked.has(id) ? skin.price : 0);
  }, 0);
  return Math.floor(total * (1 - bundle.discount));
}

/**
 * تجهيز جلد
 * @param {string} id
 * @returns {boolean} نجاح
 */
function equipSkin(id) {
  const skin = getSkin(id);
  if (!skin) return false;
  if (!unlocked.has(id)) return false;
  
  equipped[skin.category] = id;
  saveToStorage();
  notify();
  return true;
}

/**
 * الحصول على الجلد المجهز لفئة
 * @param {string} category
 * @returns {Object}
 */
function getEquipped(category) {
  const id = equipped[category];
  return getSkin(id) || getSkin(`${category}_default`);
}

/**
 * الحصول على بيانات الجلد المجهز مدمجة
 * @returns {Object} بيانات للرسم
 */
function getEquippedSkinData() {
  const body = getEquipped('body');
  const pattern = getEquipped('pattern');
  const eyes = getEquipped('eyes');
  const trail = getEquipped('trail');
  const death = getEquipped('death');
  
  return {
    body: body.data,
    pattern: pattern.data,
    eyes: eyes.data,
    trail: trail.data,
    death: death.data,
    // معرفات للمراجع
    ids: { body: body.id, pattern: pattern.id, eyes: eyes.id, trail: trail.id, death: death.id }
  };
}

/**
 * إضافة عملات
 * @param {number} amount
 */
function addCoins(amount) {
  coins += Math.floor(amount);
  saveToStorage();
  notify();
}

/**
 * إنفاق عملات
 * @param {number} amount
 * @returns {boolean} نجاح
 */
function spendCoins(amount) {
  if (coins < amount) return false;
  coins -= amount;
  saveToStorage();
  notify();
  return true;
}

/**
 * الحصول على رصيد العملات
 * @returns {number}
 */
function getCoins() {
  return coins;
}

/**
 * تحديث الإحصائيات (يُستدعى عند نهاية اللعبة)
 * @param {Object} gameStats
 */
function updateStats(gameStats) {
  if (gameStats.area) stats.totalArea += gameStats.area;
  if (gameStats.kills) stats.totalKills += gameStats.kills;
  if (gameStats.games) stats.totalGames += gameStats.games;
  if (gameStats.wins) stats.totalWins += gameStats.wins;
  if (gameStats.time) stats.totalTime += gameStats.time;
  if (gameStats.deaths) stats.totalDeaths += gameStats.deaths;
  
  // فحص شروط الفتح
  const fresh = checkUnlockConditions();
  
  saveToStorage();
  notify();
  return fresh;
}

/**
 * فحص شروط الفتح التلقائي
 */
function checkUnlockConditions() {
  const fresh = [];
  for (const [skinId, condition] of Object.entries(skinsData.unlockConditions)) {
    if (unlocked.has(skinId)) continue;
    
    let met = false;
    switch (condition.type) {
      case 'area':
        met = stats.totalArea >= condition.value;
        break;
      case 'kills':
        met = stats.totalKills >= condition.value;
        break;
      case 'games':
        met = stats.totalGames >= condition.value;
        break;
      case 'win':
      case 'wins':
        met = stats.totalWins >= condition.value;
        break;
      case 'time':
        met = stats.totalTime >= condition.value;
        break;
      case 'deaths':
        met = stats.totalDeaths >= condition.value;
        break;
    }
    
    if (met) {
      unlockSkin(skinId);
      fresh.push(getSkin(skinId));
    }
  }
  return fresh;
}

/**
 * الحصول على الإحصائيات
 * @returns {Object}
 */
function getStats() {
  return { ...stats };
}

/**
 * الاشتراك في تغييرات الجلود
 * @param {Function} callback
 * @returns {Function} دالة إلغاء الاشتراك
 */
function subscribe(callback) {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

/**
 * الحصول على بيانات الحزم
 * @returns {Array}
 */
function getBundles() {
  return skinsData.bundles.map(bundle => {
    const skins = bundle.skins.map(id => getSkin(id)).filter(Boolean);
    const totalOriginal = skins.reduce((sum, s) => sum + s.price, 0);
    return {
      ...bundle,
      skins,
      totalOriginal,
      discountedPrice: Math.floor(totalOriginal * (1 - bundle.discount)),
      ownedCount: bundle.skins.filter(id => unlocked.has(id)).length
    };
  });
}

/**
 * إعادة تعيين كل شيء (للاختبار)
 */
function resetAll() {
  coins = skinsData.startingCoins;
  Object.assign(equipped, {
    body: 'body_default',
    pattern: 'pattern_none',
    eyes: 'eyes_default',
    trail: 'trail_default',
    death: 'death_default'
  });
  unlocked.clear();
  skinsData.skins.filter(s => s.unlocked).forEach(s => unlocked.add(s.id));
  Object.assign(stats, {
    totalArea: 0,
    totalKills: 0,
    totalGames: 0,
    totalWins: 0,
    totalTime: 0,
    totalDeaths: 0
  });
  saveToStorage();
  notify();
}

// تهيئة عند التحميل
loadFromStorage();

/**
 * فئة مدير الجلود (للاستخدام كـ ES Module)
 */
export class SkinManager {
  static getSkin(id) { return getSkin(id); }
  static getSkinsByCategory(category) { return getSkinsByCategory(category); }
  static isUnlocked(id) { return isUnlocked(id); }
  static unlockSkin(id) { return unlockSkin(id); }
  static buySkin(id) { return buySkin(id); }
  static buyBundle(id) { return buyBundle(id); }
  static equipSkin(id) { return equipSkin(id); }
  static getEquipped(category) { return getEquipped(category); }
  static getEquippedSkinData() { return getEquippedSkinData(); }
  static addCoins(amount) { addCoins(amount); }
  static spendCoins(amount) { return spendCoins(amount); }
  static getCoins() { return getCoins(); }
  static updateStats(gameStats) { return updateStats(gameStats); }
  static getStats() { return getStats(); }
  static subscribe(callback) { return subscribe(callback); }
  static getBundles() { return getBundles(); }
  static getBundlePrice(id) { return getBundlePrice(id); }
  static resetAll() { resetAll(); }
}

// دوال مساعدة للتصدير المباشر
export {
  getSkin,
  getSkinsByCategory,
  isUnlocked,
  unlockSkin,
  buySkin,
  buyBundle,
  equipSkin,
  getEquipped,
  getEquippedSkinData,
  addCoins,
  spendCoins,
  getCoins,
  updateStats,
  getStats,
  subscribe,
  getBundles,
  resetAll,
  skinsData
};