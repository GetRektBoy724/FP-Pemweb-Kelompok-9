-- CreateIndex
CREATE INDEX "Campaign_title_idx" ON "Campaign"("title");

-- CreateIndex
CREATE INDEX "Issue_title_idx" ON "Issue"("title");

-- CreateIndex
CREATE INDEX "IssueNews_newsId_idx" ON "IssueNews"("newsId");

-- CreateIndex
CREATE INDEX "News_title_idx" ON "News"("title");
