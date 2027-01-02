---
title: "Building an AI chat and evals for my blog"
type: post
date: 2027-01-02
excerpt: In this article, I share how I built an AI chat that answers questions about my blog articles and how I tested the answers.
url: ask-my-blog
canonical: true
twitterLink:
extraContent:
---

I have been learning about AI engineering (shoutout to [LLM Zoomcamp](https://github.com/DataTalksClub/llm-zoomcamp)) and I wanted to apply my new skills, so I decided to add a feature that lets users ask a question on my blog. You can try it right now with the "Ask a question" button on this page, and the code is [on GitHub](https://github.com/curiousdirection/ask-my-blog). In this article, I share how I built it and tested the answers.

<!--more-->
<!-- og:description -->

<figure>
  <img class="image--light" src="/img/ask-my-blog/question-box.png" width="400" alt="The question box, as a chat about the URL shortener article. A reader asks: why didn't you use redis? The answer says that David left Redis out of the final design for two reasons, and explains them">
  <img class="image--dark" src="/img/ask-my-blog/question-box-dark.png" width="400" alt="The question box, as a chat about the URL shortener article. A reader asks: why didn't you use redis? The answer says that David left Redis out of the final design for two reasons, and explains them">
  <figcaption>A question about my URL shortener article</figcaption>
</figure>

## How it works

![Architecture: the question box calls a Lambda function, which counts the question in DynamoDB, asks a model on Amazon Bedrock, and saves the question and answer in CloudWatch](/img/ask-my-blog/architecture.svg)

The question box sends the question and the chat to a Lambda function. The function adds the whole article and sends everything to a model on Amazon Bedrock. It is written in Python and uses Pydantic AI to call the model.

## One article, not the whole blog

I originally planned to answer questions about the whole blog. For that, I had to search for the right parts of the right articles before the model could answer (aka RAG). But if a reader already has the article open, I can copy the whole article into the prompt and I don't have to do RAG.

## Choosing a model

I didn't want to spend much money here so I decided to go with the AWS free plan, which limited me to the models I could get on Amazon Bedrock (I even had to contact support to get any access at all). My account is also heavily rate-limited, so if you get an error, that might be why.

I started with Amazon Nova 2 Lite, which is fast and cheap, but the answers were terrible. It once summarised my [URL shortener article](https://learnitmyway.com/url-shortener/) by saying that the solution avoids vendor lock-in and cold starts. The article says the exact opposite. I had an LLM grade 20 answers from each model and checked some of the grades myself (more on testing later). Amazon Ergo 1.0 performed much better than Nova 2 Lite. Other models were also considered (see [Decision record](https://github.com/curiousdirection/ask-my-blog/blob/main/docs/decisions/0002-use-ergo-to-answer-questions.md)).

## Adding follow-up questions

<img class="image--light" src="/img/ask-my-blog/follow-up.png" width="480" alt="The text field of the chat, which says: Ask a follow-up question">
<img class="image--dark" src="/img/ask-my-blog/follow-up-dark.png" width="480" alt="The text field of the chat, which says: Ask a follow-up question">

A model doesn't remember anything between questions, so each follow-up has to include the earlier questions and answers. I let the browser keep the chat and send it along, so I don't need a database for it. The downside is that every follow-up sends more text to the model.

## Testing (evals)

Evals are tests that check the quality of a model's answers.

### 30 test questions

I got an LLM to generate 30 questions about my articles, each with a short note on what a good answer looks like. Some of them are questions that the article doesn't answer, such as "can I choose my own short link?" for my [URL shortener article](https://learnitmyway.com/url-shortener/). In that case the model should say that the article doesn't cover it, instead of making something up.

I kept 10 of the questions apart and didn't use them to improve the prompt. Otherwise I could end up with a prompt that only works for the questions I had already seen (aka overfitting).

### Fixing the prompt

Reading the answers showed me problems I hadn't thought of. For example, one of the questions was "what would you do differently?" about the URL shortener. The article doesn't answer that directly, but the model gave its own advice and wrote it as if it was mine ("two things I'd reconsider"). So I added a rule to the prompt:

> Do not give your own opinions or advice.

After that, the model stopped making up advice for me.

### Checks that don't need a model

Some rules are easy to check in code. The answers should be short and talk about "David" instead of using "I", so a script counts the words and looks for the wrong pronouns. It's free and gives the same result every time. It makes sense to start with these checks and only use a model for what code can't check.

### A model that grades the answers

Using a model as a judge is considered a best practice, so I added one. It gets the article, the question and the answer, and then says if the answer is good or bad, and why.

To test it, I needed answers with the correct grade. I took 30 answers to my test questions and had an LLM grade them. Then I graded them myself before I looked at its grades. That gave me 12 bad and 18 good answers.

Ideally, the judge is a different model from the one that answers the questions, because a model might be too kind to its own answers. So I also tried a few others, but all alternatives either performed worse or were a lot more expensive. I stayed with Ergo, which missed 5 of the 12 bad answers, so I still have to read the answers myself.

I also considered Jev, which is made for pass or fail decisions, but it wouldn't be able to say why an answer failed, so I would have to find the problem myself before I could fix it.

For more on why I chose Ergo as the judge, see the [Decision record](https://github.com/curiousdirection/ask-my-blog/blob/main/docs/decisions/0003-use-ergo-as-the-judge.md).

### Testing follow-up questions

When I added follow-up questions, I also got an LLM to generate 5 test chats. For example, in one of them the reader asks about the tech stack of the URL shortener and then says "are you sure?". The model should stick to what the article says instead of agreeing with the reader, and it did.

### When to run the evals

I decided against running the evals in CI. Every run costs money and my account is rate-limited. Instead, I added [a reminder to CLAUDE.md](https://github.com/curiousdirection/ask-my-blog/blob/main/CLAUDE.md) to run them when the prompt or the model changes, and to read all the answers.

## Asking readers for feedback

My test questions are synthetic so I also ask readers to rate the answers. They are the only ones who know if an answer helped them. A thumbs down tells me which answer to read first, and the question can become a new test question.

## Monitoring

To see what happens with real readers, I have a CloudWatch dashboard with these charts:

- Questions per day, to see if anyone is using it
- Cost per day, so that I don't get a surprise on my bill
- Time per answer, both the median and the slowest
- Failed calls per day, with rate limits separate from other errors
- Ratings per day, thumbs up and thumbs down

![Four bar charts of the dashboard: questions per day, cost per day, time per answer and ratings per day. The cost is about 2 cents or less on each day](/img/ask-my-blog/dashboard.png)

From the dashboard and the logs, I already noticed that summarising an article can take a while. A next step could be to have a summary ready for each article.

## Limiting costs and abuse

Every answer costs money, so I also needed a limit on the number of questions. Follow-ups count too. A visitor can ask 10 questions per hour and the whole site can answer 100 per day. I chose the simplest option, a counter that starts again at 0 every hour. At 100 questions per day, the most I would pay for answers is about 50 cents a day.

For more on why I chose this counter (aka a fixed window counter) to limit questions, see the [Decision record](https://github.com/curiousdirection/ask-my-blog/blob/main/docs/decisions/0001-limit-questions-with-a-fixed-window-counter.md).

## Final thoughts

Thank you for coming along for the ride. Please try out the chat so I can start replacing the synthetic questions with anonymised ones from real users! Of course, feel free to scrutinise the implementation [on GitHub](https://github.com/curiousdirection/ask-my-blog).

If you'd like to see what I build next, you can follow me [on X](https://x.com/learnitmyway).
