const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbw4YlciZ7fy3dOYRS3JkrWx669RxfmyiSfhRI5-HZcCQkrrTPTRTBXgCtNjNHZ5k7RdCQ/exec';

export const googleApi = {
  async execute(action, payload = {}) {
    const response = await fetch(SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({ action, payload })
    });
    return await response.json();
  }
};