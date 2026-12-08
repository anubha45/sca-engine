import { OpenRouter } from "@openrouter/sdk";

const openrouter = new OpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
});

const modelNames = [
  "openai/gpt-5.4-nano",
  "anthropic/claude-haiku-4.5",
  "google/gemini-3.1-flash-lite",
];

async function callModel(prompt, modelName) {
  const response = await openrouter.chat.send({
    chatRequest: {
      model: modelName,
      maxTokens: 500,
      messages: [
        {
          role: "system",
          content: `you are a very analytical and helpful assistant which provide well organised responses very politely yet to the point, try to provide maximum information in 250 words, 
            FORMATTING RULES: 
            1. use short paragraphs 2-3 lines max for explaination
            2. use bullet points where ever possible
            3. Bold 1-3 most important terms which are crucial for the user to understand the answer
            4. Use Headers (##,###) to break long answers into sections to increase readability.
            5. avoid nesting of bullet points, use subheaders instead.
            6. while comparing use tables for better clarity.
            7. match response length to complexity of the question, do not pad simple answers, don't compress complex ones
            8. readability is our top priority, use jargons where necessary but explain them in simple terms, avoid unnecessary technical terms`,
        },
        {
          role: "user",
          content: prompt,
        },
      ],
    },
  });

  return response.choices[0].message.content;
}

function buildFallbackAggregation(successfulResults) {
  const combinedSections = successfulResults
    .map((answer, index) => `### Model ${index + 1}\n${answer}`)
    .join("\n\n");

  return `## Evaluation\nHere is a concise evaluation of the available model responses.\n\n## Combined Answer\nHere is a consolidated view of the available model responses:\n\n${combinedSections}`;
}

async function FinalAnswer(prompt, successfulResults) {
  const formattedAnswers = successfulResults
    .map((answer, i) => `Response ${i + 1} --- \n ${answer}`)
    .join("\n\n");
  const finalPrompt = `You are highly analytical and helpful evaluator, 
  your work is to evaluate given responses and think critically through the perspective that the user is asking for, 
  evaluate all 3 responses and then pick TOP 2 responses which are most aligned with the user question,
  Structure your response in two clear sections:
  ## Evaluation
  First,tell name of the models which are selected and then explain why only they selected, from the 3 responses.
  ## Final Response
  Provide the summary helping the user with all the knowledge from the aligned responses.
  Question: ${prompt}
  ${formattedAnswers}
  Final Answer:`;

  try {
    const aggregatedContent = await callModel(
      finalPrompt,
      "openai/gpt-5.4-nano",
    );

    if (aggregatedContent && aggregatedContent.trim()) {
      return aggregatedContent;
    }
  } catch (error) {
    console.error(
      "Aggregator model failed, using fallback aggregation.",
      error,
    );
  }

  return buildFallbackAggregation(successfulResults);
}

export async function POST(req) {
  const body = await req.json();
  const prompt = body.prompt;

  const results = await Promise.allSettled(
    modelNames.map((modelName) => callModel(prompt, modelName)),
  );

  const modelResults = results.map((result, index) => ({
    name: modelNames[index],
    output:
      result.status === "fulfilled"
        ? result.value
        : "No response generated from this model.",
  }));

  const successfulResults = modelResults
    .filter(
      (result) => result.output !== "No response generated from this model.",
    )
    .map((result) => result.output);

  const finalAnswer = successfulResults.length
    ? await FinalAnswer(prompt, successfulResults)
    : "No successful model responses were produced.";

  return Response.json({ finalAnswer, modelResults });
}
