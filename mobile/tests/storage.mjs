/** AsyncStorage in memory. Set `failNext` to make the next save fail, as when the device is full. */
export const saved = new Map();
export const control = { failNext: false };

export default {
  async getItem(key) {
    return saved.get(key) ?? null;
  },
  async setItem(key, value) {
    if (control.failNext) {
      control.failNext = false;
      throw new Error('Storage is full');
    }
    saved.set(key, value);
  },
  async removeItem(key) {
    saved.delete(key);
  },
};
