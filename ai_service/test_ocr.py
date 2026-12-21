import io
import unittest
from PIL import Image, ImageDraw, ImageFont
from fastapi.testclient import TestClient
from main import app

class ServiceTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
    def test_health(self):
        self.assertEqual(self.client.get('/health').status_code, 200)
        self.assertEqual(self.client.get('/').status_code, 200)
    def test_ocr(self):
        image = Image.new('RGB', (1400, 600), 'white')
        font = ImageFont.truetype('DejaVuSans.ttf', 36)
        ImageDraw.Draw(image).multiline_text((40,40), 'Patient: Rahul Patil\nAge: 28 years\nGender: Male\nBlood Pressure: 120/80 mmHg\nPulse Rate: 92 bpm\nTemperature: 101.2 F\nSpO2: 98%\nSymptoms: Fever, cough', font=font, fill='black', spacing=12)
        buf = io.BytesIO(); image.save(buf, format='PNG')
        for route in ('/ocr','/api/ocr/extract'):
            r = self.client.post(route, files={'file': ('test.png',buf.getvalue(),'image/png')})
            self.assertEqual(r.status_code,200,r.text)
            d=r.json(); self.assertEqual(d['name'],'Rahul Patil'); self.assertEqual(d['age'],'28'); self.assertEqual(d['vitals'],{'bp':'120/80','hr':'92','temp':'101.2','spo2':'98'})
    def test_invalid(self):
        self.assertEqual(self.client.post('/ocr',files={'file':('bad.png',b'bad','image/png')}).status_code,422)
        self.assertEqual(self.client.post('/ocr',files={'file':('bad.txt',b'bad','text/plain')}).status_code,415)
        b=io.BytesIO(); Image.new('RGB',(500,500),'white').save(b,format='PNG')
        self.assertEqual(self.client.post('/ocr',files={'file':('blank.png',b.getvalue(),'image/png')}).status_code,422)
    def test_other_routes(self):
        self.assertEqual(self.client.post('/extract-patient-info',json={'ocr_text':'Patient: Rahul Patil\nAge: 28'}).json()['patientName'],'Rahul Patil')
        self.assertEqual(self.client.post('/nlp_query',json={'query':'over 50','patients':[{'age':60},{'age':20}]}).json()['patients'],[{'age':60}])
        self.assertEqual(self.client.post('/analyze-case',json={'age':28,'gender':'Male','symptoms':['fever'],'vitals':{}}).status_code,200)
if __name__=='__main__': unittest.main()
