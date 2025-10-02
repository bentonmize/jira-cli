import axios from 'axios';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

async function debugAuth() {
  const email = process.env.JIRA_EMAIL;
  const token = process.env.JIRA_TOKEN;
  const url = process.env.JIRA_URL;

  console.log('🔍 Debug Authentication');
  console.log(`Email: ${email}`);
  console.log(`Token: ${token?.substring(0, 10)}...${token?.substring(token.length - 4)}`);
  console.log(`URL: ${url}`);
  
  // Try different authentication methods
  const authMethods = [
    {
      name: 'Basic Auth (email:token)',
      config: {
        auth: {
          username: email,
          password: token
        }
      }
    },
    {
      name: 'Authorization Header (Manual)',
      config: {
        headers: {
          'Authorization': `Basic ${Buffer.from(`${email}:${token}`).toString('base64')}`
        }
      }
    },
    {
      name: 'API v3 instead of v2',
      config: {
        auth: {
          username: email,
          password: token
        }
      },
      endpoint: '/rest/api/3/myself'
    }
  ];

  for (const method of authMethods) {
    try {
      console.log(`\n🧪 Testing: ${method.name}`);
      
      const endpoint = method.endpoint || '/rest/api/2/myself';
      const response = await axios.get(`${url}${endpoint}`, {
        ...method.config,
        timeout: 10000,
        validateStatus: () => true // Don't throw on 4xx/5xx
      });

      console.log(`✅ Status: ${response.status}`);
      if (response.status === 200) {
        console.log(`🎉 SUCCESS! User: ${response.data.displayName}`);
        return;
      } else if (response.status === 401) {
        console.log(`❌ 401 Unauthorized`);
      } else {
        console.log(`⚠️  Unexpected status: ${response.status}`);
      }

    } catch (error: any) {
      console.log(`❌ Error: ${error.message}`);
      if (error.code === 'ENOTFOUND') {
        console.log('   💡 Check VPN connection');
      }
    }
  }
}

debugAuth().catch(console.error);