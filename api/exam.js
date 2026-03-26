export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { mode = '六科', weakTopics = [], existingIds = [] } = req.body;

  const subjectConfig = {
    '六科': { subjects: ['chinese','math','english','physics','chemistry','geography'], counts: [3,3,3,3,3,3] },
    '主科': { subjects: ['chinese','math','english'], counts: [6,6,6] },
    '理综': { subjects: ['physics','chemistry','geography'], counts: [6,6,6] }
  };

  const config = subjectConfig[mode] || subjectConfig['六科'];
  const subjectMap = { physics:'物理', chemistry:'化学', geography:'地理', chinese:'语文', math:'数学', english:'英语' };

  const prompt = `你是高考出题组长，为江苏昆山高二学生出一套${mode}综合模拟试卷。

出题要求：
- 模式：${mode}
- 各科题数：${config.subjects.map((s,i)=>`${subjectMap[s]}${config.counts[i]}题`).join('、')}
- 难度分布：30%基础，50%进阶，20%高考
- 重点覆盖薄弱知识点：${weakTopics.join('、') || '综合覆盖'}
- 排除ID：${existingIds.slice(-20).join(',')}
- 题目质量要高，贴近新高考I卷真题

直接输出JSON（不要任何额外内容）：
{
  "title": "试卷名称",
  "total_score": 100,
  "time_limit": 30,
  "questions": [
    {
      "id": "exam_${Date.now()}_1",
      "subject": "physics",
      "topic": "知识点",
      "difficulty": "基础",
      "score": 5,
      "text": "题目",
      "options": ["A. 选项","B. 选项","C. 选项","D. 选项"],
      "answer": 0,
      "analysis": "解析",
      "tip": "🔑 口诀",
      "knowledgePoints": ["知识点"],
      "aiGenerated": true
    }
  ]
}`;

  try {
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}` },
      body: JSON.stringify({ model: 'deepseek-chat', max_tokens: 6000, temperature: 0.6,
        messages: [{ role: 'user', content: prompt }] })
    });
    if (!response.ok) throw new Error(`API ${response.status}`);
    const data = await response.json();
    const text = data.choices[0].message.content.trim();
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('No JSON');
    const exam = JSON.parse(match[0]);
    return res.status(200).json({ success: true, exam });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}
