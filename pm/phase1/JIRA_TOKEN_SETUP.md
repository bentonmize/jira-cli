# Getting Your JIRA API Token for jira.dexcom.com

## Step-by-Step Token Creation

### Option 1: Self-Service (Most Common)
1. **Go to your JIRA profile**
   - Navigate to: `https://jira.dexcom.com`
   - Log in with your normal credentials
   - Click your profile picture/avatar (top right)
   - Select "Account Settings" or "Profile"

2. **Find API Token section**
   - Look for "Security" tab
   - Or "API tokens" section
   - Or "Personal Access Tokens"

3. **Create new token**
   - Click "Create API token" or "Generate token"
   - Give it a name like "Productivity Agent" or "CLI Access"
   - Copy the token immediately (you can't see it again!)

### Option 2: Atlassian Account (If using Atlassian Cloud)
1. **Go to Atlassian Account**
   - Visit: https://id.atlassian.com/manage-profile/security/api-tokens
   - Log in with your Dexcom/work credentials

2. **Create API token**
   - Click "Create API token"
   - Label: "JIRA CLI Agent"
   - Copy the token

### Option 3: Ask IT/Admin (Enterprise Setup)
If the above don't work, your company might have:
- **Custom token management**
- **SSO/SAML restrictions**
- **Admin-managed tokens**

Contact your IT with:
> "I need a JIRA API token for automation/CLI access. Can you help me generate one or point me to the right process?"

## Testing Your Token

Once you have it, test with:

```bash
# Replace YOUR_EMAIL and YOUR_TOKEN
curl -u "your.email@dexcom.com:YOUR_TOKEN" \
  "https://jira.dexcom.com/rest/api/2/myself"
```

**If successful, you'll see your user info in JSON format.**

## Common Token Locations in JIRA

### Atlassian Cloud (jira.dexcom.com might be this):
- Profile → Security → API tokens

### JIRA Server/Data Center:
- Profile → Personal Access Tokens
- Or: Administration → User Management → Your User → API tokens

### Custom Enterprise Setup:
- Could be anywhere - ask IT

## What the Token Looks Like
- **Length**: Usually 24+ characters
- **Format**: Random letters/numbers like `ATATT3xFfGF0T4JbOmN...`
- **Case sensitive**: Copy exactly

## Security Notes for Medical Environment
- ✅ **API tokens are more secure than passwords**
- ✅ **Can be revoked without changing password**
- ✅ **Scoped to specific permissions**
- ✅ **Have audit trails**
- ✅ **Don't expire like session cookies**

## Your Agent Setup
Once you have the token:

```bash
# Store securely (don't commit to git!)
echo "JIRA_EMAIL=your.email@dexcom.com" > .env
echo "JIRA_TOKEN=your_api_token_here" >> .env
echo "JIRA_URL=https://jira.dexcom.com" >> .env
```

## Troubleshooting

**If you can't find API token options:**
1. Your company might use SSO/SAML
2. Tokens might be admin-managed
3. Feature might be disabled
4. Different JIRA version/setup

**Try this curl first (with your normal password):**
```bash
curl -u "your.email@dexcom.com:your_normal_password" \
  "https://jira.dexcom.com/rest/api/2/myself"
```

If that works, then API access is available and you just need the token process.

**If that fails with auth error:**
- Your company uses different authentication
- Might need VPN connection
- Might need to ask IT for API access

## Next Steps
1. Try to find API token in your JIRA profile
2. If not found, ask IT for guidance
3. Test token with curl command above
4. Build agent once token works

Would you like me to help you test the token once you get it?