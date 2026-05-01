export const interactions = [
  { id: "1", sender: "Alice Martin", channel: "email", message: "I haven't received my order confirmation yet. Can you check?", priority: "high", status: "new", timestamp: "2026-02-12T09:15:00" },
  { id: "2", sender: "Bob Chen", channel: "chat", message: "How do I reset my password?", priority: "low", status: "resolved", timestamp: "2026-02-12T08:42:00" },
  { id: "3", sender: "Clara Dupont", channel: "social", message: "Your product is amazing! But delivery was slow.", priority: "medium", status: "in-progress", timestamp: "2026-02-12T10:03:00" },
  { id: "4", sender: "David Kim", channel: "email", message: "Billing discrepancy on my last invoice — charged twice.", priority: "high", status: "new", timestamp: "2026-02-12T07:30:00" },
  { id: "5", sender: "Eva Rodriguez", channel: "chat", message: "Can I upgrade my subscription mid-cycle?", priority: "medium", status: "in-progress", timestamp: "2026-02-11T16:20:00" },
  { id: "6", sender: "Frank Müller", channel: "email", message: "Requesting a refund for order #4521.", priority: "high", status: "new", timestamp: "2026-02-11T14:55:00" },
  { id: "7", sender: "Grace Lee", channel: "social", message: "Love the new feature update! 🎉", priority: "low", status: "resolved", timestamp: "2026-02-11T12:10:00" },
  { id: "8", sender: "Hugo Bernard", channel: "chat", message: "My account is locked after too many login attempts.", priority: "high", status: "in-progress", timestamp: "2026-02-11T11:05:00" },
  { id: "9", sender: "Isla Nakamura", channel: "email", message: "How do I export my data in CSV format?", priority: "low", status: "resolved", timestamp: "2026-02-10T17:45:00" },
  { id: "10", sender: "Jules Petit", channel: "social", message: "Experiencing lag on the mobile app. Very frustrating.", priority: "medium", status: "new", timestamp: "2026-02-10T15:30:00" },
  { id: "11", sender: "Kara Smith", channel: "email", message: "Need to update the shipping address for order #4590.", priority: "medium", status: "in-progress", timestamp: "2026-02-10T13:00:00" },
  { id: "12", sender: "Leo Tremblay", channel: "chat", message: "Is there a student discount available?", priority: "low", status: "new", timestamp: "2026-02-10T10:20:00" },
  { id: "13", sender: "Mia Johnson", channel: "email", message: "API integration returning 500 errors consistently.", priority: "high", status: "new", timestamp: "2026-02-09T09:00:00" },
  { id: "14", sender: "Noah Garcia", channel: "social", message: "When will the dark mode be available?", priority: "low", status: "resolved", timestamp: "2026-02-09T08:15:00" },
  { id: "15", sender: "Olivia Wang", channel: "chat", message: "Payment failed but money was deducted from my account.", priority: "high", status: "in-progress", timestamp: "2026-02-08T19:40:00" },
];

export const aiSuggestions = [
  { id: "s1", interactionId: "1", text: "I apologize for the delay. Let me look up your order and resend the confirmation email right away.", confidence: 0.92 },
  { id: "s2", interactionId: "1", text: "Could you provide your order number so I can track the confirmation status?", confidence: 0.85 },
  { id: "s3", interactionId: "4", text: "I can see the duplicate charge. I've initiated a refund for the extra amount — it should appear within 3-5 business days.", confidence: 0.94 },
  { id: "s4", interactionId: "6", text: "Your refund request for order #4521 has been submitted. You'll receive a confirmation email shortly.", confidence: 0.90 },
  { id: "s5", interactionId: "8", text: "I've unlocked your account. For security, please reset your password using the link I'm sending to your email.", confidence: 0.88 },
  { id: "s6", interactionId: "13", text: "Our engineering team is aware of the API issue and is deploying a fix. ETA: 2 hours. I'll follow up once resolved.", confidence: 0.91 },
  { id: "s7", interactionId: "15", text: "I can confirm the payment didn't go through on our end. The hold on your account should be released within 24-48 hours.", confidence: 0.87 },
  // Facebook / social channel comments
  { id: "s8", interactionId: "3", text: "Thanks so much for the kind words, and sorry about the delivery delay. We're working with our shipping partner to speed this up for next time.", confidence: 0.9 },
  { id: "s9", interactionId: "3", text: "We really appreciate your feedback, Clara. I’ve flagged the delivery issue so we can improve that part of the experience.", confidence: 0.86 },
  { id: "s10", interactionId: "7", text: "Thank you, Grace! We're thrilled that you're enjoying the new feature update 🙌", confidence: 0.93 },
  { id: "s11", interactionId: "10", text: "I’m sorry about the lag you’re experiencing on mobile. Could you confirm which device and OS version you’re using so we can investigate?", confidence: 0.89 },
  { id: "s12", interactionId: "10", text: "Our team is currently optimizing the mobile app performance. Your feedback helps us prioritize this work—thanks for letting us know.", confidence: 0.87 },
  { id: "s13", interactionId: "14", text: "Dark mode is on our roadmap and we know it’s a popular request. We’ll share an update on our page as soon as it’s ready.", confidence: 0.9 },
  { id: "s14", interactionId: "14", text: "Thanks for checking in, Noah! In the meantime, you can lower your screen brightness or use system-wide dark mode if available.", confidence: 0.82 },
];

export const getStatusCounts = () => {
  const counts = { new: 0, "in-progress": 0, resolved: 0 };
  interactions.forEach((i) => {
    counts[i.status] += 1;
  });
  return Object.entries(counts).map(([name, value]) => ({ name, value }));
};

export const getPriorityCounts = () => {
  const counts = { low: 0, medium: 0, high: 0 };
  interactions.forEach((i) => {
    counts[i.priority] += 1;
  });
  return Object.entries(counts).map(([name, value]) => ({ name, value }));
};

export const getChannelCounts = () => {
  const counts = { email: 0, chat: 0, social: 0 };
  interactions.forEach((i) => {
    counts[i.channel] += 1;
  });
  return Object.entries(counts).map(([name, value]) => ({ name, value }));
};

export const getInteractionsByDate = () => {
  const dateMap = {};
  interactions.forEach((i) => {
    const date = new Date(i.timestamp).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    dateMap[date] = (dateMap[date] || 0) + 1;
  });
  // Sort by date
  const sortedDates = Object.keys(dateMap).sort((a, b) => {
    return new Date(a) - new Date(b);
  });
  return sortedDates.map((date) => ({
    date,
    count: dateMap[date],
  }));
};

export const getStatusPriorityMatrix = () => {
  const matrix = {};
  interactions.forEach((i) => {
    const key = `${i.status}-${i.priority}`;
    matrix[key] = (matrix[key] || 0) + 1;
  });
  return matrix;
};

