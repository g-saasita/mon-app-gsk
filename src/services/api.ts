const API_BASE = '';

const getHeaders = () => {
  const token = localStorage.getItem('gsk_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
  };
};

export const api = {
  async post(endpoint: string, data: any) {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      console.error(`Failed to parse JSON from ${endpoint}. Response:`, text);
      throw { error: 'Invalid JSON response', details: text };
    }
    if (!res.ok) throw json;
    return json;
  },
  async get(endpoint: string) {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      headers: getHeaders(),
    });
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      console.error(`Failed to parse JSON from ${endpoint}. Response:`, text);
      throw { error: 'Invalid JSON response', details: text };
    }
    if (!res.ok) throw json;
    return json;
  },
  async patch(endpoint: string, data: any) {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      console.error(`Failed to parse JSON from ${endpoint}. Response:`, text);
      throw { error: 'Invalid JSON response', details: text };
    }
    if (!res.ok) throw json;
    return json;
  },
  async delete(endpoint: string) {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch (e) {
      console.error(`Failed to parse JSON from ${endpoint}. Response:`, text);
      throw { error: 'Invalid JSON response', details: text };
    }
    if (!res.ok) throw json;
    return json;
  }
};
