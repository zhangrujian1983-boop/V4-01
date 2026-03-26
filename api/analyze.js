export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { question, selectedAnswer, isCorrect, subject, studentHistory } = req.body;
  const subjectMap = { physics:'物理', chemistry:'化学', geography:'地理', chinese:'语文', math:'数学', english:'英语' };
  const subjectCN = subjectMap[subject] || subject;

  const historyNote = studentHistory
    ? `学生近期在"${studentHistory.weakTopics?.join('、') || '综合'}"方面较薄弱，正确率${studentHistory.rate || 0}%。`
    : '';

  const prompt = `你是高中${subjectCN}家教老师，正在给基础薄弱的高二学生讲解一道题。${historyNote}

题目：${question.text}
选项：${(question.options||[]).join(' | ')}
正确答案：${question.options?.[question.answer]}
学生选择：${question.options?.[selectedAnswer] || '未选'}
结果：${isCorrect ? '✅正确' : '❌错误'}

请用以下结构输出解析（JSON格式，不要有任何额外内容）：
{
  "result": "${isCorrect ? 'correct' : 'wrong'}",
  "headline": "${isCorrect ? '答对了！思路很清晰！' : '答错了，没关系，我们来搞懂它！'}",
  "why_correct": "为什么答案是${question.options?.[question.answer]}（2-3句话，口语化）",
  "steps": [
    {"step": 1, "title": "步骤标题", "content": "步骤内容，可含LaTeX公式用$...$包裹", "formula": "如果有独立公式用$$...$$，否则为空字符串"}
  ],
  "why_wrong": "${isCorrect ? '' : '学生选错的原因分析，帮助避免下次犯同样错误'}",
  "distractors": [
    {"option": "A", "reason": "为什么这个选项错了或对了"}
  ],
  "memory_tip": "🔑 一句话记忆口诀",
  "related_knowledge": ["相关知识点1", "相关知识点2"],
  "encouragement": "一句鼓励的话（针对学生当前状态）"
}`;

  try {
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}` },
      body: JSON.stringify({ model: 'deepseek-chat', max_tokens: 1500, temperature: 0.4,
        messages: [{ role: 'user', content: prompt }] })
    });
    if (!response.ok) throw new Error(`API ${response.status}`);
    const data = await response.json();
    const text = data.choices[0].message.content.trim();
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('No JSON');
    const analysis = JSON.parse(match[0]);
    return res.status(200).json({ success: true, analysis });
  } catch (err) {
    // 降级：返回本地解析
    return res.status(200).json({
      success: true,
      analysis: {
        result: isCorrect ? 'correct' : 'wrong',
        headline: isCorrect ? '答对了！' : '答错了，看看解析！',
        why_correct: question.analysis || '请查看本地解析。',
        steps: [{ step: 1, title: '解析', content: question.analysis || '', formula: '' }],
        why_wrong: '',
        distractors: [],
        memory_tip: question.tip || '',
        related_knowledge: question.knowledgePoints || [],
        encouragement: '继续加油！'
      },
      source: 'local'
    });
  }
}
