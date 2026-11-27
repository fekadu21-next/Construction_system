// services/helpers.js
export async function unwrap(request, fallbackMessage) {
  try {
    const { data } = await request;
    return data?.success ? data : { success: false, error: data?.message || fallbackMessage };
  } catch (err) {
    console.error(fallbackMessage, err);
    return {
      success: false,
      error: err.response?.data?.message || err.message || fallbackMessage,
    };
  }
}