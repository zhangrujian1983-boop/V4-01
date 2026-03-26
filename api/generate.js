export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { subject, topic, difficulty, exclude = [], count = 5, mode = 'practice' } = req.body;

  const subjectMap = { physics:'物理', chemistry:'化学', geography:'地理', chinese:'语文', math:'数学', english:'英语' };
  const subjectCN = subjectMap[subject] || subject;

  const systemPrompt = `你是专业高中${subjectCN}高考出题老师，为江苏苏州昆山高二学生出题。
严格遵循新高考全国I卷考纲，题目准确权威，解析详细通俗。
必须严格按JSON格式输出，不要有任何额外文字或markdown标记。`;

  const userPrompt = `出${count}道${subjectCN}单项选择题。
要求：
- 知识点范围：${topic}
- 难度：${difficulty}（基础=直接考概念；进阶=需要推理计算；高考=综合应用）
- 排除已有题目ID：${exclude.slice(-30).join(',')}
- 贴近新高考I卷真题风格
- 解析分步骤，通俗易懂，像家教老师讲解
- 每题包含LaTeX数学公式（用$$...$$包裹行间公式，$...$包裹行内公式）
- 每题必须有记忆口诀

直接输出JSON数组：
[{
  "id": "${subject}_ai_${Date.now()}_1",
  "subject": "${subject}",
  "topic": "${topic}",
  "difficulty": "${difficulty}",
  "source": "AI生成",
  "text": "题目内容（可含LaTeX公式）",
  "options": ["A. 选项", "B. 选项", "C. 选项", "D. 选项"],
  "answer": 0,
  "analysis": "分步解析，通俗易懂",
  "tip": "🔑 记忆口诀",
  "knowledgePoints": ["知识点1","知识点2"],
  "hasFormula": false,
  "aiGenerated": true
}]`;

  try {
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}` },
      body: JSON.stringify({ model: 'deepseek-chat', max_tokens: 4000, temperature: 0.7,
        messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }] })
    });
    if (!response.ok) throw new Error(`API ${response.status}`);
    const data = await response.json();
    const text = data.choices[0].message.content.trim();
    const match = text.match(/\[[\s\S]*\]/);
    if (!match) throw new Error('No JSON found');
    const questions = JSON.parse(match[0]);
    return res.status(200).json({ success: true, questions });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message, questions: [] });
  }
}
